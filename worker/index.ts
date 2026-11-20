import { neon } from '@neondatabase/serverless'
import { jwtVerify, createRemoteJWKSet } from 'jose'

interface Env {
  DATABASE_URL?: string
  FIREBASE_PROJECT_ID?: string
  BITCOIN_NETWORK?: string
  EVIDENCE_BUCKET?: R2Bucket
  DEMO_UID?: string
}

const firebaseKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))
// API calls are same-origin from the app; deliberately omit Access-Control-Allow-Origin.
const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', 'strict-transport-security': 'max-age=31536000; includeSubDomains' }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET, POST, PATCH, PUT, OPTIONS', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '600', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'strict-transport-security': 'max-age=31536000; includeSubDomains' } })
    if (url.pathname === '/api/health') return ok({ app: 'TontineKit', databaseConfigured: Boolean(env.DATABASE_URL), authenticationConfigured: Boolean(env.FIREBASE_PROJECT_ID), network: env.BITCOIN_NETWORK ?? 'signet' })

    const projectId = env.FIREBASE_PROJECT_ID
    const databaseUrl = env.DATABASE_URL
    if (!projectId || !databaseUrl) return fail('This service is not fully connected yet.', 503)
    const sql = neon(databaseUrl)
    const inviteInfoPath = url.pathname.match(/^\/api\/invites\/([A-Za-z0-9_-]{32,100})$/)
    if (inviteInfoPath && request.method === 'GET') {
      const tokenHash = await hashToken(inviteInfoPath[1])
      const rows = await sql`SELECT i.expires_at, m.user_uid, m.display_name AS member_name, g.name AS circle_name, g.contribution_xof, g.frequency FROM circle_invites i JOIN circle_members m ON m.id = i.member_id JOIN circles g ON g.id = i.group_id WHERE i.token_hash = ${tokenHash} AND i.accepted_at IS NULL AND i.expires_at > NOW() LIMIT 1`
      if (!rows.length || rows[0].user_uid) return fail('This invitation is invalid, expired, or already used.', 404)
      return ok({ invitation: { memberName: rows[0].member_name, circleName: rows[0].circle_name, contributionXof: Number(rows[0].contribution_xof), frequency: rows[0].frequency, expiresAt: rows[0].expires_at } })
    }
    const uid = await authenticate(request, projectId)
    if (!uid) return fail('Sign in again to continue.', 401)
    if (env.DEMO_UID && uid === env.DEMO_UID && !['GET', 'HEAD'].includes(request.method)) return fail('Judge mode is read-only. Your sample circles and records cannot be changed.', 403)

    try {
      const payoutReceiptPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/cycles\/([0-9a-f-]{36})\/signet-receipts$/i)
      if (payoutReceiptPath && request.method === 'POST') {
        const [, groupId, cycleId] = payoutReceiptPath
        const body = await readBody(request)
        const txid = typeof body.txid === 'string' ? body.txid.trim().toLowerCase() : ''
        const recipientAddress = typeof body.recipientAddress === 'string' ? body.recipientAddress.trim() : ''
        const amountSats = positiveInteger(body.amountSats)
        const payoutMemberId = typeof body.payoutMemberId === 'string' ? body.payoutMemberId : ''
        if (!/^[0-9a-f]{64}$/.test(txid) || !/^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$/i.test(recipientAddress) || !amountSats) return fail('Enter a valid Signet transaction ID, test-network recipient, and sat amount.', 400)
        const cycle = await sql`SELECT cc.id, m.signet_address FROM circle_cycles cc JOIN circles g ON g.id = cc.group_id JOIN circle_members m ON m.group_id = g.id WHERE cc.id = ${cycleId} AND cc.group_id = ${groupId} AND g.owner_uid = ${uid} AND cc.closed_at IS NOT NULL AND cc.payout_member_id = ${payoutMemberId} AND m.id = ${payoutMemberId} LIMIT 1`
        if (!cycle.length) return fail('Close the cycle and choose its recorded payout recipient before attaching a Signet receipt.', 409)
        if (!cycle[0].signet_address || cycle[0].signet_address !== recipientAddress) return fail('The receipt recipient must match the Signet address linked by the payout member.', 409)
        const verified = await verifySignetTransaction(txid, recipientAddress, amountSats)
        if (verified.error && verified.status === 422) return fail(verified.error, verified.status)
        const pending = Boolean(verified.error)
        const verificationStatus = pending ? 'pending' : verified.confirmed ? 'confirmed' : 'unconfirmed'
        const receipt = await sql`INSERT INTO cycle_signet_receipts(group_id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, block_height, verified_at, verification_status, created_by) VALUES (${groupId}, ${cycleId}, ${payoutMemberId}, ${recipientAddress}, ${amountSats}, ${txid}, ${pending ? false : verified.confirmed}, ${pending ? null : verified.blockHeight}, ${pending ? null : new Date().toISOString()}, ${verificationStatus}, ${uid}) ON CONFLICT (cycle_id, txid) DO UPDATE SET confirmed = cycle_signet_receipts.confirmed OR EXCLUDED.confirmed, block_height = COALESCE(EXCLUDED.block_height, cycle_signet_receipts.block_height), verified_at = COALESCE(EXCLUDED.verified_at, cycle_signet_receipts.verified_at), verification_status = CASE WHEN EXCLUDED.verification_status = 'pending' THEN cycle_signet_receipts.verification_status ELSE EXCLUDED.verification_status END WHERE cycle_signet_receipts.group_id = EXCLUDED.group_id AND cycle_signet_receipts.payout_member_id = EXCLUDED.payout_member_id AND cycle_signet_receipts.recipient_address = EXCLUDED.recipient_address AND cycle_signet_receipts.amount_sats = EXCLUDED.amount_sats RETURNING id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, block_height, verified_at, verification_status`
        if (!receipt.length) return fail('This transaction receipt could not be attached to this circle.', 409)
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${payoutMemberId}, 'cycle.signet_receipt_attached', ${JSON.stringify({ cycleId, receiptId: receipt[0].id, txid, amountSats, verificationStatus: receipt[0].verification_status })}::jsonb)`
        return ok({ receipt: signetReceiptJson(receipt[0]), verificationMessage: pending ? verified.error : null }, 201)
      }

      const verifyPayoutReceiptPath = url.pathname.match(/^\/api\/signet-receipts\/([0-9a-f-]{36})\/verify$/i)
      if (verifyPayoutReceiptPath && request.method === 'POST') {
        const receipt = await sql`SELECT r.id, r.group_id, r.cycle_id, r.payout_member_id, r.recipient_address, r.amount_sats, r.txid, r.verification_status FROM cycle_signet_receipts r JOIN circles g ON g.id = r.group_id WHERE r.id = ${verifyPayoutReceiptPath[1]} AND g.owner_uid = ${uid} LIMIT 1`
        if (!receipt.length) return fail('Signet receipt not found.', 404)
        const verified = await verifySignetTransaction(receipt[0].txid, receipt[0].recipient_address, Number(receipt[0].amount_sats))
        if (verified.error && verified.status === 422) {
          const rejected = await sql`UPDATE cycle_signet_receipts SET confirmed = FALSE, block_height = NULL, verification_status = 'rejected', verified_at = NOW() WHERE id = ${receipt[0].id} RETURNING id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, block_height, verified_at, verification_status`
          if (receipt[0].verification_status !== 'rejected') await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${receipt[0].group_id}, ${uid}, ${receipt[0].payout_member_id}, 'cycle.signet_receipt_status_changed', ${JSON.stringify({ cycleId: receipt[0].cycle_id, receiptId: receipt[0].id, txid: receipt[0].txid, from: receipt[0].verification_status, to: 'rejected' })}::jsonb)`
          return ok({ receipt: signetReceiptJson(rejected[0]), verificationMessage: verified.error })
        }
        if (verified.error) {
          const pending = await sql`UPDATE cycle_signet_receipts SET verification_status = CASE WHEN verification_status = 'pending' THEN 'pending' ELSE verification_status END WHERE id = ${receipt[0].id} RETURNING id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, block_height, verified_at, verification_status`
          if (receipt[0].verification_status !== pending[0].verification_status) await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${receipt[0].group_id}, ${uid}, ${receipt[0].payout_member_id}, 'cycle.signet_receipt_status_changed', ${JSON.stringify({ cycleId: receipt[0].cycle_id, receiptId: receipt[0].id, txid: receipt[0].txid, from: receipt[0].verification_status, to: pending[0].verification_status })}::jsonb)`
          return ok({ receipt: signetReceiptJson(pending[0]), verificationMessage: verified.error })
        }
        const status = verified.confirmed ? 'confirmed' : 'unconfirmed'
        const updated = await sql`UPDATE cycle_signet_receipts SET confirmed = ${verified.confirmed}, block_height = ${verified.blockHeight}, verified_at = NOW(), verification_status = ${status} WHERE id = ${receipt[0].id} RETURNING id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, block_height, verified_at, verification_status`
        if (receipt[0].verification_status !== status) await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${receipt[0].group_id}, ${uid}, ${receipt[0].payout_member_id}, 'cycle.signet_receipt_status_changed', ${JSON.stringify({ cycleId: receipt[0].cycle_id, receiptId: receipt[0].id, txid: receipt[0].txid, from: receipt[0].verification_status, to: status, blockHeight: verified.blockHeight })}::jsonb)`
        return ok({ receipt: signetReceiptJson(updated[0]), verificationMessage: null })
      }

      const signetTransactionPath = url.pathname.match(/^\/api\/signet\/transactions\/([0-9a-f]{64})$/i)
      if (signetTransactionPath && request.method === 'GET') {
        const recipientAddress = url.searchParams.get('recipient') ?? ''
        const amountSats = positiveInteger(url.searchParams.get('amountSats'))
        if (!/^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$/i.test(recipientAddress) || !amountSats) return fail('Provide the transaction recipient and sat amount to verify.', 400)
        const verified = await verifySignetTransaction(signetTransactionPath[1].toLowerCase(), recipientAddress, amountSats)
        if (verified.error) return fail(verified.error, verified.status)
        return ok({ txid: signetTransactionPath[1].toLowerCase(), network: 'Signet', confirmed: verified.confirmed, blockHeight: verified.blockHeight, explorerUrl: `https://mempool.space/signet/tx/${signetTransactionPath[1].toLowerCase()}`, verifiedAt: new Date().toISOString() })
      }

      if (url.pathname === '/api/groups' && request.method === 'GET') {
        const circles = await sql`SELECT id, name, contribution_xof, frequency, due_day, created_at FROM circles WHERE owner_uid = ${uid} ORDER BY created_at DESC`
        const groups = []
        for (const circle of circles) {
          if (uid !== env.DEMO_UID) await ensureCycles(sql, circle)
          const members = await sql`SELECT m.id, m.display_name, m.created_at, (m.user_uid IS NOT NULL) AS joined, m.signet_address, m.signet_address_confirmed_at FROM circle_members m WHERE m.group_id = ${circle.id} ORDER BY m.payout_position, m.created_at ASC`
          const entries = await sql`SELECT c.id, c.member_id, m.display_name AS member_name, c.amount_xof, c.note, c.created_at, c.confirmed_at, c.cycle_id FROM contributions c JOIN circle_members m ON m.id = c.member_id WHERE c.group_id = ${circle.id} ORDER BY c.created_at DESC LIMIT 20`
          const total = await sql`SELECT COALESCE(SUM(amount_xof), 0)::int AS total FROM contributions WHERE group_id = ${circle.id}`
          const perMember = await sql`SELECT member_id, COALESCE(SUM(amount_xof), 0)::int AS total FROM contributions WHERE group_id = ${circle.id} GROUP BY member_id`
          const totals = new Map(perMember.map((row) => [row.member_id, Number(row.total)]))
          groups.push({
            id: circle.id,
            name: circle.name,
            contributionXof: Number(circle.contribution_xof),
            frequency: circle.frequency,
            dueDay: Number(circle.due_day),
            createdAt: circle.created_at,
            memberCount: members.length,
            totalXof: Number(total[0]?.total ?? 0),
            members: members.map((member) => ({ id: member.id, displayName: member.display_name, contributionsTotal: totals.get(member.id) ?? 0, joined: Boolean(member.joined), signetAddress: member.signet_address, signetAddressConfirmedAt: member.signet_address_confirmed_at })),
            recentContributions: entries.map(contributionJson),
          })
        }
        return ok({ groups })
      }

      if (url.pathname === '/api/groups' && request.method === 'POST') {
        const body = await readBody(request)
        const name = cleanText(body.name, 80)
        const amount = positiveInteger(body.contributionXof)
        const frequency = body.frequency === 'monthly' ? 'monthly' : body.frequency === 'weekly' ? 'weekly' : null
        const dueDay = Number(body.dueDay ?? (frequency === 'weekly' ? 5 : 1))
        const validDueDay = Number.isInteger(dueDay) && (frequency === 'monthly' ? dueDay >= 1 && dueDay <= 28 : dueDay >= 0 && dueDay <= 6)
        if (!name || !amount || !frequency || !validDueDay) return fail('Enter a circle name, contribution amount, schedule, and valid due day.', 400)
        const rows = await sql`INSERT INTO circles (owner_uid, name, contribution_xof, frequency, due_day) VALUES (${uid}, ${name}, ${amount}, ${frequency}, ${dueDay}) RETURNING id, name, contribution_xof, frequency, due_day, created_at`
        const circle = rows[0]
        await ensureCycles(sql, circle)
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, event_type, details) VALUES (${circle.id}, ${uid}, 'circle.created', ${JSON.stringify({ name: circle.name, contributionXof: amount, frequency })}::jsonb)`
        await sql`INSERT INTO circle_rule_versions(group_id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid) VALUES (${circle.id}, ${amount}, ${frequency}, ${dueDay}, '[]'::jsonb, '', ${uid})`
        return ok({ group: { id: circle.id, name: circle.name, contributionXof: Number(circle.contribution_xof), frequency: circle.frequency, dueDay: Number(circle.due_day), createdAt: circle.created_at, memberCount: 0, totalXof: 0, members: [], recentContributions: [] } }, 201)
      }

      if (url.pathname === '/api/analytics' && request.method === 'GET') {
        const monthlyRows = await sql`SELECT to_char(date_trunc('month', c.created_at), 'YYYY-MM') AS period, COALESCE(SUM(c.amount_xof), 0)::int AS total_xof, COUNT(*)::int AS record_count FROM contributions c JOIN circles g ON g.id = c.group_id WHERE g.owner_uid = ${uid} AND c.created_at >= date_trunc('month', NOW()) - INTERVAL '5 months' GROUP BY date_trunc('month', c.created_at) ORDER BY date_trunc('month', c.created_at)`
        const circleRows = await sql`SELECT g.id, g.name, COALESCE(SUM(c.amount_xof), 0)::int AS total_xof, COUNT(c.id)::int AS record_count FROM circles g LEFT JOIN contributions c ON c.group_id = g.id WHERE g.owner_uid = ${uid} GROUP BY g.id, g.name ORDER BY total_xof DESC, g.created_at DESC`
        const memberRows = await sql`SELECT m.id, m.display_name, g.name AS circle_name, COALESCE(SUM(c.amount_xof), 0)::int AS total_xof FROM circle_members m JOIN circles g ON g.id = m.group_id LEFT JOIN contributions c ON c.member_id = m.id WHERE g.owner_uid = ${uid} GROUP BY m.id, m.display_name, g.name ORDER BY total_xof DESC, m.display_name LIMIT 12`
        return ok({
          monthly: monthlyRows.map((row) => ({ period: row.period, totalXof: Number(row.total_xof), recordCount: Number(row.record_count) })),
          circles: circleRows.map((row) => ({ id: row.id, name: row.name, totalXof: Number(row.total_xof), recordCount: Number(row.record_count) })),
          members: memberRows.map((row) => ({ id: row.id, name: row.display_name, circleName: row.circle_name, totalXof: Number(row.total_xof) })),
        })
      }

      if (url.pathname === '/api/reports/contributions' && request.method === 'GET') {
        const rows = await sql`SELECT c.id, c.member_id, m.display_name AS member_name, g.name AS circle_name, c.amount_xof, c.note, c.created_at, c.confirmed_at, c.cycle_id FROM contributions c JOIN circles g ON g.id = c.group_id JOIN circle_members m ON m.id = c.member_id WHERE g.owner_uid = ${uid} ORDER BY c.created_at DESC LIMIT 1001`
        const hasMore = rows.length > 1000
        return ok({ hasMore, contributions: rows.slice(0, 1000).map(contributionJson) })
      }

      const publicInviteAccept = url.pathname.match(/^\/api\/invites\/([A-Za-z0-9_-]{32,100})\/accept$/)
      if (publicInviteAccept && request.method === 'POST') {
        const tokenHash = await hashToken(publicInviteAccept[1])
        const invite = await sql`SELECT i.id, i.group_id, i.member_id, m.user_uid FROM circle_invites i JOIN circle_members m ON m.id = i.member_id WHERE i.token_hash = ${tokenHash} AND i.expires_at > NOW() LIMIT 1`
        if (!invite.length) return fail('This invitation is invalid or expired.', 404)
        if (invite[0].user_uid && invite[0].user_uid !== uid) return fail('This member is already linked to another account.', 409)
        const joined = await sql`UPDATE circle_members SET user_uid = ${uid} WHERE id = ${invite[0].member_id} AND (user_uid IS NULL OR user_uid = ${uid}) RETURNING id`
        if (!joined.length) return fail('This invitation has already been accepted.', 409)
        await sql`UPDATE circle_invites SET accepted_at = COALESCE(accepted_at, NOW()), accepted_by_uid = ${uid} WHERE member_id = ${invite[0].member_id} AND accepted_at IS NULL`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, event_type, details) VALUES (${invite[0].group_id}, ${uid}, ${invite[0].member_id}, 'member.joined', '{}'::jsonb)`
        return ok({ joined: true })
      }

      if (url.pathname === '/api/member/circles' && request.method === 'GET') {
        const rows = await sql`SELECT g.id, g.name, g.contribution_xof, g.frequency, g.due_day, g.created_at, m.id AS member_id, m.display_name AS member_name, m.signet_address, m.signet_address_confirmed_at FROM circle_members m JOIN circles g ON g.id = m.group_id WHERE m.user_uid = ${uid} ORDER BY g.created_at DESC`
        const circles = []
        for (const row of rows) {
          await ensureCycles(sql, row)
          const people = await sql`SELECT id, display_name FROM circle_members WHERE group_id = ${row.id} ORDER BY payout_position, created_at ASC`
          const cycleRows = await sql`SELECT id, due_date, payout_date, planned_contribution_xof, planned_member_count FROM circle_cycles WHERE group_id = ${row.id} AND due_date >= CURRENT_DATE - 30 ORDER BY due_date ASC LIMIT 16`
          const entries = await sql`SELECT c.id, c.member_id, m.display_name AS member_name, c.amount_xof, c.note, c.created_at, c.confirmed_at, c.cycle_id FROM contributions c JOIN circle_members m ON m.id = c.member_id WHERE c.group_id = ${row.id} ORDER BY c.created_at DESC LIMIT 80`
          circles.push({ id: row.id, name: row.name, memberId: row.member_id, memberName: row.member_name, signetAddress: row.signet_address, signetAddressConfirmedAt: row.signet_address_confirmed_at, contributionXof: Number(row.contribution_xof), frequency: row.frequency, dueDay: Number(row.due_day), members: people.map((m) => ({ id: m.id, displayName: m.display_name })), cycles: cycleRows.map((c) => ({ id: c.id, dueAt: c.due_date, payoutAt: c.payout_date, targetXof: Number(c.planned_contribution_xof) * Number(c.planned_member_count), members: people.map((m) => { const memberEntries = entries.filter((x) => x.member_id === m.id && x.cycle_id === c.id); const entry = memberEntries.at(0); const totalAmount = memberEntries.reduce((sum, x) => sum + Number(x.amount_xof), 0); const confirmed = memberEntries.length > 0 && memberEntries.every((x) => Boolean(x.confirmed_at)); return { id: m.id, name: m.display_name, status: memberEntries.length ? (totalAmount < Number(c.planned_contribution_xof) ? 'partial' : confirmed ? 'paid' : 'awaiting-confirmation') : (String(c.due_date) < todayIso() ? 'late' : 'pending'), contribution: entry ? { id: entry.id, amountXof: totalAmount, confirmedAt: confirmed ? entry.confirmed_at : null, createdAt: entry.created_at, note: entry.note } : null } }) })), contributions: entries.map(contributionJson) })
        }
        return ok({ circles })
      }

      const memberSignetAddressPath = url.pathname.match(/^\/api\/member\/circles\/([0-9a-f-]{36})\/signet-address$/i)
      if (memberSignetAddressPath && request.method === 'PUT') {
        const groupId = memberSignetAddressPath[1]
        const body = await readBody(request)
        const address = typeof body.address === 'string' ? body.address.trim() : ''
        if (!/^(tb1|bcrt1|[mn2])[a-zA-HJ-NP-Z0-9]{20,90}$/i.test(address)) return fail('Connect a valid Bitcoin test-network wallet address.', 400)
        const member = await sql`UPDATE circle_members m SET signet_address = ${address}, signet_address_confirmed_at = NOW(), signet_address_confirmed_by_uid = ${uid} FROM circles g WHERE m.group_id = ${groupId} AND m.user_uid = ${uid} AND g.id = m.group_id RETURNING m.id, m.group_id, m.signet_address, m.signet_address_confirmed_at`
        if (!member.length) return fail('You are not a linked member of this circle.', 404)
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${member[0].id}, 'member.signet_address_linked', ${JSON.stringify({ addressSuffix: address.slice(-8) })}::jsonb)`
        return ok({ signetAddress: member[0].signet_address, confirmedAt: member[0].signet_address_confirmed_at })
      }

      const memberConfirmPath = url.pathname.match(/^\/api\/member\/contributions\/([0-9a-f-]{36})\/confirm$/i)
      if (memberConfirmPath && request.method === 'POST') {
        const rows = await sql`SELECT c.id, c.group_id, c.member_id, c.amount_xof, c.confirmed_at FROM contributions c JOIN circle_members m ON m.id = c.member_id WHERE c.id = ${memberConfirmPath[1]} AND m.user_uid = ${uid} LIMIT 1`
        if (!rows.length) return fail('Contribution not found for your account.', 404)
        if (!rows[0].confirmed_at) {
          await sql`UPDATE contributions SET confirmed_at = NOW(), confirmed_by_uid = ${uid} WHERE id = ${rows[0].id} AND confirmed_at IS NULL`
          await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${rows[0].group_id}, ${uid}, ${rows[0].member_id}, ${rows[0].id}, 'contribution.confirmed', ${JSON.stringify({ amountXof: Number(rows[0].amount_xof) })}::jsonb)`
        }
        return ok({ confirmed: true })
      }

      if (url.pathname === '/api/member/disputes' && request.method === 'GET') {
        const disputes = await sql`SELECT d.id, d.contribution_id, d.group_id, d.member_id, g.name AS circle_name, m.display_name AS member_name, c.amount_xof, c.created_at AS contribution_created_at, d.explanation, d.status, d.organizer_response, d.created_at, d.updated_at FROM contribution_disputes d JOIN contributions c ON c.id = d.contribution_id JOIN circle_members m ON m.id = d.member_id JOIN circles g ON g.id = d.group_id WHERE d.opened_by_uid = ${uid} AND m.user_uid = ${uid} ORDER BY d.created_at DESC LIMIT 100`
        return ok({ disputes: disputes.map(disputeJson) })
      }

      const memberDisputePath = url.pathname.match(/^\/api\/member\/contributions\/([0-9a-f-]{36})\/disputes$/i)
      if (memberDisputePath && request.method === 'POST') {
        const body = await readBody(request)
        const explanation = cleanText(body.explanation, 500)
        if (!explanation || explanation.length < 5) return fail('Explain what looks incorrect (5–500 characters).', 400)
        const entry = await sql`SELECT c.id, c.group_id, c.member_id, g.name AS circle_name, m.display_name AS member_name, c.amount_xof, c.created_at AS contribution_created_at FROM contributions c JOIN circle_members m ON m.id = c.member_id JOIN circles g ON g.id = c.group_id WHERE c.id = ${memberDisputePath[1]} AND m.user_uid = ${uid} LIMIT 1`
        if (!entry.length) return fail('Contribution not found for your account.', 404)
        const added = await sql`INSERT INTO contribution_disputes(group_id, contribution_id, member_id, opened_by_uid, explanation) VALUES (${entry[0].group_id}, ${entry[0].id}, ${entry[0].member_id}, ${uid}, ${explanation}) RETURNING id, contribution_id, group_id, member_id, explanation, status, organizer_response, created_at, updated_at`
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${entry[0].group_id}, ${uid}, ${entry[0].member_id}, ${entry[0].id}, 'contribution.disputed', ${JSON.stringify({ disputeId: added[0].id, explanation })}::jsonb)`
        return ok({ dispute: disputeJson({ ...added[0], circle_name: entry[0].circle_name, member_name: entry[0].member_name, amount_xof: entry[0].amount_xof, contribution_created_at: entry[0].contribution_created_at }) }, 201)
      }

      const circleCyclesPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/cycles$/i)
      if (circleCyclesPath && request.method === 'GET') {
        const groupId = circleCyclesPath[1]
        const circle = await sql`SELECT id, name, contribution_xof, frequency, due_day FROM circles WHERE id = ${groupId} AND owner_uid = ${uid} LIMIT 1`
        if (!circle.length) return fail('Circle not found.', 404)
        if (uid !== env.DEMO_UID) await ensureCycles(sql, circle[0])
        const members = await sql`SELECT id, display_name, signet_address, signet_address_confirmed_at, (signet_address_confirmed_by_uid IS NOT NULL) AS signet_wallet_confirmed FROM circle_members WHERE group_id = ${groupId} ORDER BY payout_position, created_at ASC`
        const cycles = await sql`SELECT id, due_date, payout_date, closed_at, payout_member_id, payout_amount_xof, close_note, planned_contribution_xof, planned_member_count FROM circle_cycles WHERE group_id = ${groupId} AND due_date >= CURRENT_DATE - 30 ORDER BY due_date ASC LIMIT 16`
        const entries = await sql`SELECT c.id, c.cycle_id, c.member_id, c.amount_xof, c.note, c.created_at, c.confirmed_at, m.display_name AS member_name FROM contributions c JOIN circle_members m ON m.id = c.member_id WHERE c.group_id = ${groupId} AND c.cycle_id IS NOT NULL ORDER BY c.created_at DESC`
        const plannedXof = Number(circle[0].contribution_xof)
        const plans = await sql`SELECT cycle_id, member_id, plan, target_date FROM contribution_catchup_plans WHERE group_id = ${groupId} ORDER BY created_at DESC`
        const memberOrder = members.map((m) => m.id)
        const payoutRows = await sql`SELECT payout_member_id, COUNT(*)::int AS count FROM circle_cycles WHERE group_id = ${groupId} AND closed_at IS NOT NULL AND payout_member_id IS NOT NULL GROUP BY payout_member_id`
        const payoutReceipts = await sql`SELECT id, cycle_id, payout_member_id, recipient_address, amount_sats, txid, confirmed, verification_status, block_height, verified_at FROM cycle_signet_receipts WHERE group_id = ${groupId} ORDER BY created_at DESC`
        return ok({ group: { id: circle[0].id, name: circle[0].name, contributionXof: plannedXof, frequency: circle[0].frequency, dueDay: Number(circle[0].due_day) }, payoutCounts: Object.fromEntries(payoutRows.map((p) => [p.payout_member_id, Number(p.count)])), cycles: cycles.map((cycle) => { const cyclePlanned = Number(cycle.planned_contribution_xof); const cycleTarget = cyclePlanned * Number(cycle.planned_member_count); return { id: cycle.id, dueAt: cycle.due_date, payoutAt: cycle.payout_date, targetXof: cycleTarget, contributionDueXof: cyclePlanned, closedAt: cycle.closed_at, payoutMemberId: cycle.payout_member_id, payoutAmountXof: cycle.payout_amount_xof == null ? null : Number(cycle.payout_amount_xof), closeNote: cycle.close_note, signetReceipts: payoutReceipts.filter((receipt) => receipt.cycle_id === cycle.id).map(signetReceiptJson), memberOrder, catchupPlans: plans.filter((p) => p.cycle_id === cycle.id).map((p) => ({ memberId: p.member_id, plan: p.plan, targetDate: p.target_date })), entries: entries.filter((entry) => entry.cycle_id === cycle.id).map((entry) => ({ id: entry.id, memberId: entry.member_id, memberName: entry.member_name, amountXof: Number(entry.amount_xof), note: entry.note, createdAt: entry.created_at, cycleId: entry.cycle_id, confirmedAt: entry.confirmed_at })), members: members.map((member) => { const memberEntries = entries.filter((entry) => entry.cycle_id === cycle.id && entry.member_id === member.id); const contribution = memberEntries.at(0); const totalAmount = memberEntries.reduce((sum, entry) => sum + Number(entry.amount_xof), 0); const confirmed = memberEntries.length > 0 && memberEntries.every((x) => Boolean(x.confirmed_at)); return { id: member.id, name: member.display_name, signetAddress: member.signet_address, signetAddressConfirmedAt: member.signet_address_confirmed_at, signetWalletConfirmed: Boolean(member.signet_wallet_confirmed), status: memberEntries.length ? (totalAmount < cyclePlanned ? 'partial' : confirmed ? 'paid' : 'awaiting-confirmation') : (String(cycle.due_date) < todayIso() ? 'late' : 'pending'), contribution: contribution ? { id: contribution.id, amountXof: totalAmount, note: contribution.note, createdAt: contribution.created_at, confirmedAt: confirmed ? contribution.confirmed_at : null } : null } }) } }) })
      }

      const closeCyclePath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/cycles\/([0-9a-f-]{36})\/close$/i)
      if (closeCyclePath && request.method === 'POST') {
        const [, groupId, cycleId] = closeCyclePath; const body = await readBody(request)
        const payoutMemberId = typeof body.payoutMemberId === 'string' ? body.payoutMemberId : ''
        const payoutAmount = body.payoutAmountXof == null ? null : positiveInteger(body.payoutAmountXof)
        const note = body.note == null ? null : cleanText(body.note, 300)
        const owns = await sql`SELECT c.id, c.planned_contribution_xof, c.planned_member_count FROM circle_cycles c JOIN circles g ON g.id = c.group_id WHERE c.id = ${cycleId} AND c.group_id = ${groupId} AND g.owner_uid = ${uid} AND c.closed_at IS NULL LIMIT 1`
        if (!owns.length) return fail('Open cycle not found.', 404)
        const members = await sql`SELECT id FROM circle_members WHERE group_id = ${groupId} AND id = ${payoutMemberId} LIMIT 1`
        if (!members.length || !payoutAmount) return fail('Select the recipient and enter the payout amount.', 400)
        const sums = await sql`SELECT COALESCE(SUM(amount_xof),0)::int AS recorded FROM contributions WHERE cycle_id = ${cycleId}`
        const payout = await sql`UPDATE circle_cycles SET closed_at = NOW(), payout_member_id = ${payoutMemberId}, payout_amount_xof = ${payoutAmount}, close_note = ${note} WHERE id = ${cycleId} AND closed_at IS NULL RETURNING id`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${payoutMemberId}, 'cycle.closed', ${JSON.stringify({ cycleId, payoutAmountXof: payoutAmount, recordedXof: Number(sums[0].recorded), targetXof: Number(owns[0].planned_contribution_xof) * Number(owns[0].planned_member_count), note })}::jsonb)`
        return ok({ closed: Boolean(payout.length), recordedXof: Number(sums[0].recorded) })
      }

      const catchupPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/cycles\/([0-9a-f-]{36})\/catchup$/i)
      if (catchupPath && request.method === 'POST') {
        const [, groupId, cycleId] = catchupPath; const body = await readBody(request)
        const memberId = typeof body.memberId === 'string' ? body.memberId : ''; const plan = cleanText(body.plan, 500); const targetDate = typeof body.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDate) ? body.targetDate : null
        const allowed = await sql`SELECT c.id FROM circle_cycles c JOIN circles g ON g.id = c.group_id JOIN circle_members m ON m.group_id = g.id WHERE c.id = ${cycleId} AND c.group_id = ${groupId} AND m.id = ${memberId} AND g.owner_uid = ${uid} LIMIT 1`
        if (!allowed.length || !plan) return fail('Choose a member and describe the agreed catch-up plan.', 400)
        const rows = await sql`INSERT INTO contribution_catchup_plans(group_id, cycle_id, member_id, plan, target_date, created_by) VALUES (${groupId}, ${cycleId}, ${memberId}, ${plan}, ${targetDate}::date, ${uid}) RETURNING id`
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${memberId}, 'catchup.plan_added', ${JSON.stringify({ cycleId, plan, targetDate })}::jsonb)`
        return ok({ id: rows[0].id }, 201)
      }

      const rulesPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/rules$/i)
      if (rulesPath && request.method === 'GET') {
        const owns = await sql`SELECT id FROM circles WHERE id = ${rulesPath[1]} AND owner_uid = ${uid} LIMIT 1`; if (!owns.length) return fail('Circle not found.', 404)
        const versions = await sql`SELECT id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid, created_at FROM circle_rule_versions WHERE group_id = ${rulesPath[1]} ORDER BY created_at DESC`
        return ok({ versions: versions.map((v) => ({ id: v.id, contributionXof: Number(v.contribution_xof), frequency: v.frequency, dueDay: Number(v.due_day), payoutOrder: v.payout_order, rules: v.rules, createdAt: v.created_at })) })
      }
      if (rulesPath && request.method === 'PATCH') {
        const body = await readBody(request); const amount = positiveInteger(body.contributionXof); const frequency = body.frequency === 'weekly' || body.frequency === 'monthly' ? body.frequency : null; const dueDay = Number(body.dueDay); const rules = typeof body.rules === 'string' ? body.rules.trim().slice(0, 2000) : ''
        if (!amount || !frequency || !Number.isInteger(dueDay) || (frequency === 'monthly' ? dueDay < 1 || dueDay > 28 : dueDay < 0 || dueDay > 6)) return fail('Enter valid circle rules and schedule.', 400)
        const circle = await sql`UPDATE circles SET contribution_xof = ${amount}, frequency = ${frequency}, due_day = ${dueDay} WHERE id = ${rulesPath[1]} AND owner_uid = ${uid} RETURNING id`; if (!circle.length) return fail('Circle not found.', 404)
        const order = await sql`SELECT id FROM circle_members WHERE group_id = ${rulesPath[1]} ORDER BY payout_position, created_at`
        await sql`DELETE FROM circle_cycles cc WHERE cc.group_id = ${rulesPath[1]} AND cc.due_date >= CURRENT_DATE AND cc.closed_at IS NULL AND NOT EXISTS (SELECT 1 FROM contributions c WHERE c.cycle_id = cc.id)`
        await ensureCycles(sql, { id: rulesPath[1], frequency, due_day: dueDay, contribution_xof: amount })
        await sql`INSERT INTO circle_rule_versions(group_id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid) VALUES (${rulesPath[1]}, ${amount}, ${frequency}, ${dueDay}, ${JSON.stringify(order.map((m) => m.id))}::jsonb, ${rules}, ${uid})`
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, event_type, details) VALUES (${rulesPath[1]}, ${uid}, 'circle.rules_changed', ${JSON.stringify({ contributionXof: amount, frequency, dueDay, rules })}::jsonb)`
        return ok({ saved: true })
      }

      const payoutOrderPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/payout-order$/i)
      if (payoutOrderPath && request.method === 'PUT') {
        const body = await readBody(request); const ids = Array.isArray(body.memberIds) ? body.memberIds.filter((v): v is string => typeof v === 'string') : []
        const members = await sql`SELECT m.id FROM circle_members m JOIN circles g ON g.id = m.group_id WHERE g.id = ${payoutOrderPath[1]} AND g.owner_uid = ${uid} ORDER BY m.payout_position, m.created_at`
        const reason = cleanText(body.reason, 300)
        if (!members.length || ids.length !== members.length || new Set(ids).size !== members.length || members.some((m) => !ids.includes(m.id)) || !reason) return fail('Provide every member once and a reason for the proposed order.', 400)
        await sql`UPDATE circle_members m SET payout_position = x.position FROM jsonb_to_recordset(${JSON.stringify(ids.map((id, index) => ({ id, position: index + 1 })))}::jsonb) AS x(id uuid, position integer) WHERE m.id = x.id`
        await sql`INSERT INTO circle_rule_versions(group_id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid) SELECT id, contribution_xof, frequency, due_day, ${JSON.stringify(ids)}::jsonb, ${reason}, ${uid} FROM circles WHERE id = ${payoutOrderPath[1]}`
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, event_type, details) VALUES (${payoutOrderPath[1]}, ${uid}, 'payout.order_changed', ${JSON.stringify({ memberIds: ids, reason })}::jsonb)`
        return ok({ saved: true })
      }

      const forecastPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/forecast$/i)
      if (forecastPath && request.method === 'GET') {
        const circle = await sql`SELECT g.id, g.contribution_xof, c.id AS cycle_id, c.due_date FROM circles g JOIN circle_cycles c ON c.group_id = g.id WHERE g.id = ${forecastPath[1]} AND g.owner_uid = ${uid} AND c.closed_at IS NULL ORDER BY c.due_date LIMIT 1`
        if (!circle.length) return fail('No open cycle found.', 404)
        const history = await sql`SELECT c.created_at, cc.due_date FROM contributions c JOIN circle_cycles cc ON cc.id = c.cycle_id WHERE c.group_id = ${forecastPath[1]} AND c.confirmed_at IS NOT NULL ORDER BY c.created_at DESC LIMIT 80`
        const lateDays = history.map((row) => Math.max(0, Math.floor((new Date(row.created_at).getTime() - new Date(`${row.due_date}T00:00:00Z`).getTime()) / 86400000)))
        const estimateDays = lateDays.length ? Math.round(lateDays.reduce((a, b) => a + b, 0) / lateDays.length) : null
        const expectedDate = new Date(`${circle[0].due_date}T00:00:00Z`); if (estimateDays !== null) expectedDate.setUTCDate(expectedDate.getUTCDate() + estimateDays)
        return ok({ forecast: { cycleId: circle[0].cycle_id, dueAt: circle[0].due_date, expectedCompletionAt: estimateDays === null ? null : expectedDate.toISOString().slice(0, 10), likelyOnSchedule: estimateDays === null ? null : estimateDays <= 0, averageDaysLate: estimateDays, sampleSize: lateDays.length, confidence: lateDays.length >= 10 ? 'moderate' : lateDays.length >= 3 ? 'low' : 'insufficient' } })
      }

      const inviteCreatePath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/members\/([0-9a-f-]{36})\/invites$/i)
      if (inviteCreatePath && request.method === 'POST') {
        const [, groupId, memberId] = inviteCreatePath
        const permitted = await sql`SELECT m.id, m.display_name, m.user_uid FROM circle_members m JOIN circles g ON g.id = m.group_id WHERE m.id = ${memberId} AND m.group_id = ${groupId} AND g.owner_uid = ${uid} LIMIT 1`
        if (!permitted.length) return fail('Member not found in this circle.', 404)
        if (permitted[0].user_uid) return fail('This member already has account access.', 409)
        const token = randomToken()
        const tokenHash = await hashToken(token)
        await sql`INSERT INTO circle_invites (group_id, member_id, token_hash, created_by, expires_at) VALUES (${groupId}, ${memberId}, ${tokenHash}, ${uid}, NOW() + INTERVAL '7 days')`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${memberId}, 'member.invited', ${JSON.stringify({ memberName: permitted[0].display_name })}::jsonb)`
        return ok({ token, expiresInDays: 7 }, 201)
      }

      if (url.pathname === '/api/disputes' && request.method === 'GET') {
        const disputes = await sql`SELECT d.id, d.contribution_id, d.group_id, d.member_id, g.name AS circle_name, m.display_name AS member_name, c.amount_xof, c.created_at AS contribution_created_at, d.explanation, d.status, d.organizer_response, d.created_at, d.updated_at FROM contribution_disputes d JOIN contributions c ON c.id = d.contribution_id JOIN circle_members m ON m.id = d.member_id JOIN circles g ON g.id = d.group_id WHERE g.owner_uid = ${uid} ORDER BY (d.status = 'open') DESC, d.created_at DESC LIMIT 100`
        return ok({ disputes: disputes.map(disputeJson) })
      }

      const resolveDisputePath = url.pathname.match(/^\/api\/disputes\/([0-9a-f-]{36})$/i)
      if (resolveDisputePath && request.method === 'PATCH') {
        const body = await readBody(request)
        const status = body.status === 'resolved' || body.status === 'dismissed' ? body.status : null
        const organizerResponse = cleanText(body.organizerResponse, 500)
        if (!status || !organizerResponse || organizerResponse.length < 3) return fail('Choose a resolution status and explain the organizer response (3–500 characters).', 400)
        const updated = await sql`UPDATE contribution_disputes d SET status = ${status}, organizer_response = ${organizerResponse}, resolved_by_uid = ${uid}, resolved_at = NOW(), updated_at = NOW() FROM circles g WHERE d.id = ${resolveDisputePath[1]} AND g.id = d.group_id AND g.owner_uid = ${uid} AND d.status = 'open' RETURNING d.id, d.group_id, d.member_id, d.contribution_id`
        if (!updated.length) return fail('Open dispute not found. Refresh the list and try again.', 409)
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${updated[0].group_id}, ${uid}, ${updated[0].member_id}, ${updated[0].contribution_id}, 'contribution.dispute_updated', ${JSON.stringify({ disputeId: updated[0].id, status, organizerResponse })}::jsonb)`
        return ok({ updated: true })
      }

      const groupAuditPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/audit$/i)
      if (groupAuditPath && request.method === 'GET') {
        const owns = await sql`SELECT id FROM circles WHERE id = ${groupAuditPath[1]} AND owner_uid = ${uid} LIMIT 1`
        if (!owns.length) return fail('Circle not found.', 404)
        const events = await sql`SELECT e.id, e.contribution_id, e.event_type, e.details, e.created_at, m.display_name AS member_name FROM circle_audit_events e LEFT JOIN circle_members m ON m.id = e.member_id WHERE e.group_id = ${groupAuditPath[1]} ORDER BY e.created_at DESC LIMIT 250`
        return ok({ events: events.map((event) => ({ id: event.id, contributionId: event.contribution_id, type: event.event_type, details: event.details, createdAt: event.created_at, memberName: event.member_name })) })
      }

      const correctionPath = url.pathname.match(/^\/api\/contributions\/([0-9a-f-]{36})$/i)
      if (correctionPath && request.method === 'PATCH') {
        const body = await readBody(request)
        const amount = positiveInteger(body.amountXof)
        const note = body.note == null ? null : cleanText(body.note, 120)
        const reason = cleanText(body.reason, 240)
        if (!amount || !reason) return fail('Enter a valid amount and the reason for this correction.', 400)
        const rows = await sql`SELECT c.id, c.group_id, c.member_id, c.amount_xof, c.note FROM contributions c JOIN circles g ON g.id = c.group_id WHERE c.id = ${correctionPath[1]} AND g.owner_uid = ${uid} LIMIT 1`
        if (!rows.length) return fail('Contribution not found.', 404)
        const before = { amountXof: Number(rows[0].amount_xof), note: rows[0].note }
        const after = { amountXof: amount, note }
        await sql`UPDATE contributions SET amount_xof = ${amount}, note = ${note}, confirmed_at = NULL, confirmed_by_uid = NULL WHERE id = ${rows[0].id}`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${rows[0].group_id}, ${uid}, ${rows[0].member_id}, ${rows[0].id}, 'contribution.corrected', ${JSON.stringify({ before, after, reason })}::jsonb)`
        return ok({ corrected: true })
      }

      const receiptPath = url.pathname.match(/^\/api\/contributions\/([0-9a-f-]{36})\/receipt$/i)
      if (receiptPath && request.method === 'GET') {
        const rows = await sql`SELECT c.id, c.amount_xof, c.note, c.created_at, c.confirmed_at, m.display_name AS member_name, g.id AS group_id, g.name AS circle_name, g.owner_uid, m.user_uid FROM contributions c JOIN circle_members m ON m.id = c.member_id JOIN circles g ON g.id = c.group_id WHERE c.id = ${receiptPath[1]} AND (g.owner_uid = ${uid} OR m.user_uid = ${uid}) LIMIT 1`
        if (!rows.length) return fail('Receipt not found.', 404)
        const history = await sql`SELECT event_type, details, created_at FROM circle_audit_events WHERE group_id = ${rows[0].group_id} AND contribution_id = ${rows[0].id} AND event_type IN ('contribution.corrected', 'contribution.confirmed') ORDER BY created_at ASC`
        return ok({ receipt: { id: rows[0].id, amountXof: Number(rows[0].amount_xof), note: rows[0].note, createdAt: rows[0].created_at, confirmedAt: rows[0].confirmed_at, memberName: rows[0].member_name, circleName: rows[0].circle_name, confirmation: rows[0].confirmed_at ? 'member-confirmed' : 'organizer-recorded', history: history.map((event) => ({ type: event.event_type, details: event.details, createdAt: event.created_at })) } })
      }

      const memberPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/members$/i)
      if (memberPath && request.method === 'POST') {
        const groupId = memberPath[1]
        const body = await readBody(request)
        const name = cleanText(body.displayName, 80)
        if (!name) return fail('Enter a member name.', 400)
        const owns = await sql`SELECT id FROM circles WHERE id = ${groupId} AND owner_uid = ${uid} LIMIT 1`
        if (!owns.length) return fail('Circle not found.', 404)
        const rows = await sql`INSERT INTO circle_members (group_id, display_name) VALUES (${groupId}, ${name}) RETURNING id, display_name`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, event_type, details) VALUES (${groupId}, ${uid}, ${rows[0].id}, 'member.added', ${JSON.stringify({ memberName: rows[0].display_name })}::jsonb)`
        return ok({ member: { id: rows[0].id, displayName: rows[0].display_name, contributionsTotal: 0 } }, 201)
      }

      const contributionPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/contributions$/i)
      if (contributionPath && request.method === 'POST') {
        const groupId = contributionPath[1]
        const body = await readBody(request)
        const memberId = typeof body.memberId === 'string' ? body.memberId : ''
        const amount = positiveInteger(body.amountXof)
        const note = body.note == null ? null : cleanText(body.note, 120)
        const clientRequestId = typeof body.clientRequestId === 'string' && /^[A-Za-z0-9-]{20,80}$/.test(body.clientRequestId) ? body.clientRequestId : null
        const requestedCycleId = typeof body.cycleId === 'string' && /^[0-9a-f-]{36}$/i.test(body.cycleId) ? body.cycleId : ''
        if (!amount || !memberId) return fail('Choose a member and enter a valid amount.', 400)
        const permitted = await sql`SELECT m.id FROM circle_members m JOIN circles g ON g.id = m.group_id WHERE m.id = ${memberId} AND m.group_id = ${groupId} AND g.owner_uid = ${uid} LIMIT 1`
        if (!permitted.length) return fail('Member not found in this circle.', 404)
        const cycles = requestedCycleId
          ? await sql`SELECT id FROM circle_cycles WHERE id = ${requestedCycleId} AND group_id = ${groupId} LIMIT 1`
          : await sql`SELECT id FROM circle_cycles WHERE group_id = ${groupId} ORDER BY (due_date < CURRENT_DATE), due_date LIMIT 1`
        if (!cycles.length) return fail('Choose a valid contribution cycle.', 400)
        const similar = await sql`SELECT id FROM contributions WHERE group_id = ${groupId} AND cycle_id = ${cycles[0].id} AND member_id = ${memberId} AND amount_xof = ${amount} LIMIT 1`
        if (similar.length && body.allowDuplicate !== true) return ok({ duplicateWarning: true, existingContributionId: similar[0].id }, 409)
        const duplicate = await sql`SELECT id, member_id, amount_xof, note, created_at, cycle_id, confirmed_at FROM contributions WHERE created_by = ${uid} AND client_request_id = ${clientRequestId} LIMIT 1`
        if (clientRequestId && duplicate.length) return ok({ contribution: { id: duplicate[0].id, memberId: duplicate[0].member_id, memberName: '', amountXof: Number(duplicate[0].amount_xof), note: duplicate[0].note, createdAt: duplicate[0].created_at, cycleId: duplicate[0].cycle_id, confirmedAt: duplicate[0].confirmed_at } })
        const rows = await sql`INSERT INTO contributions (group_id, member_id, amount_xof, note, created_by, cycle_id, client_request_id) VALUES (${groupId}, ${memberId}, ${amount}, ${note}, ${uid}, ${cycles[0].id}, ${clientRequestId}) RETURNING id, member_id, amount_xof, note, created_at, cycle_id, confirmed_at`
        const member = await sql`SELECT display_name FROM circle_members WHERE id = ${memberId}`
        await sql`INSERT INTO circle_audit_events (group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${groupId}, ${uid}, ${memberId}, ${rows[0].id}, 'contribution.recorded', ${JSON.stringify({ amountXof: amount, note })}::jsonb)`
        return ok({ contribution: { id: rows[0].id, memberId: rows[0].member_id, memberName: member[0].display_name, amountXof: Number(rows[0].amount_xof), note: rows[0].note, createdAt: rows[0].created_at, cycleId: rows[0].cycle_id, confirmedAt: rows[0].confirmed_at } }, 201)
      }

      const importPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/import$/i)
      if (importPath && request.method === 'POST') {
        const body = await readBody(request, 300_000); const rows = Array.isArray(body.rows) ? body.rows.slice(0, 500) as Array<Record<string, unknown>> : []
        const owns = await sql`SELECT id FROM circles WHERE id = ${importPath[1]} AND owner_uid = ${uid} LIMIT 1`; if (!owns.length) return fail('Circle not found.', 404)
        const members = await sql`SELECT id, display_name FROM circle_members WHERE group_id = ${importPath[1]}`
        const candidates: Array<{ row_index: number; member_id: string; amount_xof: number; note: string | null; cycle_id: string }> = []; const issues: Array<{ index: number; issue: string }> = []
        for (const [index, row] of rows.entries()) {
          const name = typeof row.memberName === 'string' ? row.memberName.trim().toLocaleLowerCase() : ''; const member = members.find((m) => String(m.display_name).toLocaleLowerCase() === name)
          const amount = positiveInteger(row.amountXof); const cycleId = typeof row.cycleId === 'string' ? row.cycleId : ''
          if (!member || !amount || !/^[0-9a-f-]{36}$/i.test(cycleId)) { issues.push({ index, issue: !member ? 'Unknown member' : !amount ? 'Invalid amount' : 'Invalid cycle' }); continue }
          candidates.push({ row_index: index, member_id: String(member.id), amount_xof: amount, note: cleanText(row.note, 120), cycle_id: cycleId })
        }
        const cycleIds = [...new Set(candidates.map((row) => row.cycle_id))]
        const validCycles = cycleIds.length ? await sql`SELECT id FROM circle_cycles WHERE group_id = ${importPath[1]} AND id IN (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(cycleIds)}::jsonb) AS t(value))` : []
        const cycleSet = new Set(validCycles.map((cycle) => String(cycle.id)))
        for (const candidate of candidates) if (!cycleSet.has(candidate.cycle_id)) { issues.push({ index: candidate.row_index, issue: 'Invalid cycle' }); candidate.row_index = -1 }
        const eligible = candidates.filter((row) => row.row_index >= 0)
        const duplicateRows = eligible.length ? await sql`SELECT DISTINCT x.row_index FROM jsonb_to_recordset(${JSON.stringify(eligible)}::jsonb) AS x(row_index integer, member_id uuid, amount_xof integer, note text, cycle_id uuid) JOIN contributions c ON c.group_id = ${importPath[1]} AND c.cycle_id = x.cycle_id AND c.member_id = x.member_id AND c.amount_xof = x.amount_xof` : []
        const duplicateSet = new Set(duplicateRows.map((row) => Number(row.row_index)))
        const seenImportKeys = new Set<string>()
        for (const row of eligible) { const key = `${row.member_id}:${row.cycle_id}:${row.amount_xof}`; if (seenImportKeys.has(key)) duplicateSet.add(row.row_index); else seenImportKeys.add(key) }
        for (const index of duplicateSet) issues.push({ index, issue: 'Possible duplicate' })
        const accepted = eligible.filter((row) => body.allowDuplicates === true || !duplicateSet.has(row.row_index))
        if (body.commit !== true) return ok({ preview: true, validCount: accepted.length, issues })
        if (!accepted.length) return ok({ imported: 0, issues })
        const inserted = await sql`WITH input AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(accepted)}::jsonb) AS x(member_id uuid, amount_xof integer, note text, cycle_id uuid)), added AS (INSERT INTO contributions(group_id, member_id, amount_xof, note, created_by, cycle_id) SELECT ${importPath[1]}, member_id, amount_xof, note, ${uid}, cycle_id FROM input RETURNING id, group_id, member_id, amount_xof), audited AS (INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) SELECT group_id, ${uid}, member_id, id, 'contribution.imported', jsonb_build_object('amountXof', amount_xof) FROM added RETURNING id) SELECT COUNT(*)::int AS imported FROM added`
        return ok({ imported: Number(inserted[0]?.imported ?? 0), issues })
      }

      const evidencePath = url.pathname.match(/^\/api\/contributions\/([0-9a-f-]{36})\/evidence$/i)
      if (evidencePath && request.method === 'POST') {
        const body = await readBody(request, 1_500_000); const note = body.privateNote == null ? null : cleanText(body.privateNote, 500); const image = typeof body.imageData === 'string' ? body.imageData : ''
        const imageMatch = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/)
        if (!note && !imageMatch) return fail('Add a private note or a PNG, JPEG, or WebP image.', 400)
        if (imageMatch && imageMatch[2].length > 1_400_000) return fail('Image is too large. Maximum image size is 1 MB.', 413)
        const entry = await sql`SELECT c.id, c.group_id FROM contributions c JOIN circles g ON g.id = c.group_id WHERE c.id = ${evidencePath[1]} AND g.owner_uid = ${uid} LIMIT 1`
        if (!entry.length) return fail('Contribution not found.', 404)
        const imageName = typeof body.fileName === 'string' ? body.fileName.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 100) : null
        const saved = await sql`INSERT INTO contribution_evidence(group_id, contribution_id, private_note, content_type, file_name, data_base64, size_bytes, created_by) VALUES (${entry[0].group_id}, ${entry[0].id}, ${note}, ${imageMatch?.[1] ?? null}, ${imageName}, ${imageMatch?.[2] ?? null}, ${imageMatch ? Math.floor(imageMatch[2].length * 0.75) : 0}, ${uid}) RETURNING id, private_note, content_type, file_name, size_bytes, created_at`
        await sql`INSERT INTO circle_audit_events(group_id, actor_uid, contribution_id, event_type, details) VALUES (${entry[0].group_id}, ${uid}, ${entry[0].id}, 'contribution.evidence_added', ${JSON.stringify({ evidenceId: saved[0].id, hasImage: Boolean(imageMatch), hasNote: Boolean(note) })}::jsonb)`
        return ok({ evidence: evidenceJson(saved[0]) }, 201)
      }
      if (evidencePath && request.method === 'GET') {
        const permitted = await sql`SELECT e.id, e.private_note, e.content_type, e.file_name, e.data_base64, e.size_bytes, e.created_at FROM contribution_evidence e JOIN circles g ON g.id = e.group_id WHERE e.contribution_id = ${evidencePath[1]} AND g.owner_uid = ${uid} ORDER BY e.created_at DESC`
        return ok({ evidence: permitted.map(evidenceJson) })
      }

      return fail('Not found.', 404)
    } catch (error) {
      if (error instanceof SyntaxError) return fail('The request body is not valid JSON.', 400)
      console.error('TontineKit API request failed:', error instanceof Error ? error.message : 'Unknown error')
      return fail('The request could not be completed. Please try again.', 500)
    }
  },
}

async function authenticate(request: Request, projectId: string): Promise<string | null> {
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return null
  try {
    const { payload } = await jwtVerify(authorization.slice(7), firebaseKeys, { audience: projectId, issuer: `https://securetoken.google.com/${projectId}`, algorithms: ['RS256'], requiredClaims: ['sub', 'iat', 'exp', 'auth_time'] })
    const now = Math.floor(Date.now() / 1000)
    if (typeof payload.sub !== 'string' || payload.sub.length < 1 || payload.sub.length > 128) return null
    if (typeof payload.iat !== 'number' || payload.iat > now + 300 || typeof payload.auth_time !== 'number' || payload.auth_time > now + 300) return null
    if (payload.user_id !== payload.sub) return null
    return payload.sub
  } catch { return null }
}

type CycleCircle = { id: string; frequency: string; due_day?: number; contribution_xof?: number }
async function ensureCycles(sql: ReturnType<typeof neon>, circle: CycleCircle) {
  const dueDay = Number(circle.due_day ?? (circle.frequency === 'weekly' ? 5 : 1))
  const now = new Date()
  const dates: Date[] = []
  if (circle.frequency === 'monthly') {
    for (let offset = -2; offset <= 6; offset++) dates.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, Math.max(1, Math.min(28, dueDay)))))
  } else {
    const targetWeekday = dueDay === 0 ? 0 : Math.min(6, Math.max(1, dueDay)) % 7
    const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
    const ahead = (targetWeekday - current.getUTCDay() + 7) % 7
    current.setUTCDate(current.getUTCDate() + ahead)
    for (let offset = -4; offset <= 12; offset++) { const date = new Date(current); date.setUTCDate(date.getUTCDate() + offset * 7); dates.push(date) }
  }
  const memberCountRows = await sql`SELECT COUNT(*)::int AS count FROM circle_members WHERE group_id = ${circle.id}`
  const memberCount = Number(memberCountRows[0]?.count ?? 0); const plannedAmount = Number(circle.contribution_xof ?? 0)
  const rows = dates.map((dueDate) => {
    const due = dueDate.toISOString().slice(0, 10)
    const payoutDate = new Date(dueDate); payoutDate.setUTCDate(payoutDate.getUTCDate() + 3)
    const payout = payoutDate.toISOString().slice(0, 10)
    return { due_date: due, payout_date: payout }
  })
  await sql`INSERT INTO circle_cycles (group_id, due_date, payout_date, planned_contribution_xof, planned_member_count) SELECT ${circle.id}, x.due_date, x.payout_date, ${plannedAmount}, ${memberCount} FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(due_date date, payout_date date) ON CONFLICT (group_id, due_date) DO UPDATE SET planned_contribution_xof = EXCLUDED.planned_contribution_xof, planned_member_count = EXCLUDED.planned_member_count WHERE circle_cycles.closed_at IS NULL AND NOT EXISTS (SELECT 1 FROM contributions c WHERE c.cycle_id = circle_cycles.id)`
}
function todayIso() { return new Date().toISOString().slice(0, 10) }
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}
async function hashToken(token: string) {
  const bytes = new TextEncoder().encode(token)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function readBody(request: Request, maxBytes = 8_192): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > maxBytes) throw new SyntaxError('Request is too large')
  const raw = await request.text()
  if (new TextEncoder().encode(raw).byteLength > maxBytes) throw new SyntaxError('Request is too large')
  const body = JSON.parse(raw) as unknown
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyntaxError('Expected JSON object')
  return body as Record<string, unknown>
}
function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim().replace(/[\u0000-\u001f\u007f]/g, '')
  return text.length > 0 && text.length <= maxLength ? text : null
}
function positiveInteger(value: unknown): number | null {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isSafeInteger(number) && number > 0 && number <= 100_000_000 ? number : null
}
function contributionJson(row: Record<string, unknown>) {
  return { id: row.id, memberId: row.member_id, memberName: row.member_name, circleName: row.circle_name, amountXof: Number(row.amount_xof), note: row.note, createdAt: row.created_at, cycleId: row.cycle_id, confirmedAt: row.confirmed_at }
}
function disputeJson(row: Record<string, unknown>) {
  return { id: row.id, contributionId: row.contribution_id, groupId: row.group_id, circleName: row.circle_name, memberId: row.member_id, memberName: row.member_name, amountXof: Number(row.amount_xof), contributionCreatedAt: row.contribution_created_at, explanation: row.explanation, status: row.status, organizerResponse: row.organizer_response, createdAt: row.created_at, updatedAt: row.updated_at }
}
function signetReceiptJson(row: Record<string, unknown>) {
  return { id: row.id, cycleId: row.cycle_id, payoutMemberId: row.payout_member_id, recipientAddress: row.recipient_address, amountSats: Number(row.amount_sats), txid: row.txid, confirmed: Boolean(row.confirmed), verificationStatus: row.verification_status ?? (row.confirmed ? 'confirmed' : 'unconfirmed'), blockHeight: row.block_height == null ? null : Number(row.block_height), verifiedAt: row.verified_at ?? null, network: 'Signet', explorerUrl: `https://mempool.space/signet/tx/${encodeURIComponent(String(row.txid))}` }
}
async function verifySignetTransaction(txid: string, recipientAddress: string, amountSats: number): Promise<{ confirmed: boolean; blockHeight: number | null; error?: never; status?: never } | { error: string; status: number; confirmed?: never; blockHeight?: never }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8_000)
  try {
    const response = await fetch(`https://mempool.space/signet/api/tx/${encodeURIComponent(txid)}`, { signal: controller.signal, headers: { accept: 'application/json' } })
    if (response.status === 404) return { error: 'The transaction has not appeared on the Signet explorer yet. It may still be propagating; try checking again shortly.', status: 404 }
    if (!response.ok) return { error: 'The Signet explorer is temporarily unavailable. Try verifying this receipt again shortly.', status: 503 }
    const transaction = await response.json() as { txid?: string; vout?: Array<{ scriptpubkey_address?: string; value?: number }>; status?: { confirmed?: boolean; block_height?: number } }
    if (transaction.txid?.toLowerCase() !== txid || !transaction.vout?.some((output) => output.scriptpubkey_address === recipientAddress && Number(output.value) === amountSats)) return { error: 'The Signet transaction does not contain the exact recipient and sat amount entered.', status: 422 }
    return { confirmed: Boolean(transaction.status?.confirmed), blockHeight: transaction.status?.block_height ?? null }
  } catch (error) {
    return { error: error instanceof Error && error.name === 'AbortError' ? 'Signet verification timed out. Try again when the connection is better.' : 'Could not reach the Signet explorer. Try again shortly.', status: 503 }
  } finally { clearTimeout(timeout) }
}
function evidenceJson(row: Record<string, unknown>) { return { id: row.id, privateNote: row.private_note, contentType: row.content_type, fileName: row.file_name, imageData: row.data_base64 && row.content_type ? `data:${row.content_type};base64,${row.data_base64}` : null, sizeBytes: Number(row.size_bytes), createdAt: row.created_at } }
function ok(body: unknown, status = 200) { return Response.json(body, { status, headers: jsonHeaders }) }
function fail(error: string, status: number) { return Response.json({ error }, { status, headers: jsonHeaders }) }
