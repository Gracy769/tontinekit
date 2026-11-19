import { neon } from '@neondatabase/serverless'
import { jwtVerify, createRemoteJWKSet } from 'jose'
import { BIP322 } from '@arkade-os/sdk'
import { base64 } from '@scure/base'
import { Transaction } from '@scure/btc-signer/transaction.js'
import { RawWitness } from '@scure/btc-signer/script.js'

interface Env {
  DATABASE_URL?: string
  FIREBASE_PROJECT_ID?: string
  BITCOIN_NETWORK?: string
}

const firebaseKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))
const jsonHeaders = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'authorization, content-type', 'access-control-max-age': '600' } })
    if (url.pathname === '/api/health') return ok({ app: 'TontineKit', databaseConfigured: Boolean(env.DATABASE_URL), authenticationConfigured: Boolean(env.FIREBASE_PROJECT_ID), network: env.BITCOIN_NETWORK ?? 'signet' })

    const projectId = env.FIREBASE_PROJECT_ID
    const databaseUrl = env.DATABASE_URL
    if (!projectId || !databaseUrl) return fail('This service is not fully connected yet.', 503)
    const uid = await authenticate(request, projectId)
    if (!uid) return fail('Sign in again to continue.', 401)
    const sql = neon(databaseUrl)

    try {
      if (url.pathname === '/api/groups' && request.method === 'GET') {
        const circles = await sql`SELECT id, name, contribution_xof, frequency, created_at FROM circles WHERE owner_uid = ${uid} ORDER BY created_at DESC`
        const groups = []
        for (const circle of circles) {
          const members = await sql`SELECT id, display_name, created_at FROM circle_members WHERE group_id = ${circle.id} ORDER BY created_at ASC`
          const entries = await sql`SELECT c.id, c.member_id, m.display_name AS member_name, c.amount_xof, c.note, c.created_at FROM contributions c JOIN circle_members m ON m.id = c.member_id WHERE c.group_id = ${circle.id} ORDER BY c.created_at DESC LIMIT 20`
          const total = await sql`SELECT COALESCE(SUM(amount_xof), 0)::int AS total FROM contributions WHERE group_id = ${circle.id}`
          const perMember = await sql`SELECT member_id, COALESCE(SUM(amount_xof), 0)::int AS total FROM contributions WHERE group_id = ${circle.id} GROUP BY member_id`
          const totals = new Map(perMember.map((row) => [row.member_id, Number(row.total)]))
          groups.push({
            id: circle.id,
            name: circle.name,
            contributionXof: Number(circle.contribution_xof),
            frequency: circle.frequency,
            createdAt: circle.created_at,
            memberCount: members.length,
            totalXof: Number(total[0]?.total ?? 0),
            members: members.map((member) => ({ id: member.id, displayName: member.display_name, contributionsTotal: totals.get(member.id) ?? 0 })),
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
        if (!name || !amount || !frequency) return fail('Enter a circle name, a valid contribution amount, and a schedule.', 400)
        const rows = await sql`INSERT INTO circles (owner_uid, name, contribution_xof, frequency) VALUES (${uid}, ${name}, ${amount}, ${frequency}) RETURNING id, name, contribution_xof, frequency, created_at`
        const circle = rows[0]
        return ok({ group: { id: circle.id, name: circle.name, contributionXof: Number(circle.contribution_xof), frequency: circle.frequency, createdAt: circle.created_at, memberCount: 0, totalXof: 0, members: [], recentContributions: [] } }, 201)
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
        return ok({ member: { id: rows[0].id, displayName: rows[0].display_name, contributionsTotal: 0 } }, 201)
      }

      const contributionPath = url.pathname.match(/^\/api\/groups\/([0-9a-f-]{36})\/contributions$/i)
      if (contributionPath && request.method === 'POST') {
        const groupId = contributionPath[1]
        const body = await readBody(request)
        const memberId = typeof body.memberId === 'string' ? body.memberId : ''
        const amount = positiveInteger(body.amountXof)
        const note = body.note == null ? null : cleanText(body.note, 120)
        if (!amount || !memberId) return fail('Choose a member and enter a valid amount.', 400)
        const permitted = await sql`SELECT m.id FROM circle_members m JOIN circles g ON g.id = m.group_id WHERE m.id = ${memberId} AND m.group_id = ${groupId} AND g.owner_uid = ${uid} LIMIT 1`
        if (!permitted.length) return fail('Member not found in this circle.', 404)
        const rows = await sql`INSERT INTO contributions (group_id, member_id, amount_xof, note, created_by) VALUES (${groupId}, ${memberId}, ${amount}, ${note}, ${uid}) RETURNING id, member_id, amount_xof, note, created_at`
        const member = await sql`SELECT display_name FROM circle_members WHERE id = ${memberId}`
        return ok({ contribution: { id: rows[0].id, memberId: rows[0].member_id, memberName: member[0].display_name, amountXof: Number(rows[0].amount_xof), note: rows[0].note, createdAt: rows[0].created_at } }, 201)
      }

      if (url.pathname === '/api/wallet' && request.method === 'GET') {
        const rows = await sql`SELECT address, network FROM bitcoin_wallets WHERE user_uid = ${uid} LIMIT 1`
        return ok({ wallet: rows[0] ? { address: rows[0].address, network: rows[0].network } : null })
      }

      if (url.pathname === '/api/wallet/challenge' && request.method === 'POST') {
        const body = await readBody(request)
        const address = typeof body.address === 'string' ? body.address.trim() : ''
        if (!/^tb1q[ac-hj-np-z02-9]{20,80}$/i.test(address)) return fail('Use a native SegWit Bitcoin Signet address.', 400)
        const origin = url.origin
        const id = crypto.randomUUID()
        const issued = new Date().toISOString()
        const message = `TontineKit Signet wallet verification\nOrigin: ${origin}\nAccount: ${uid}\nAddress: ${address}\nNonce: ${id}\nIssued: ${issued}\n\nSigning proves control of this testnet address only. It does not authorize a Bitcoin payment.`
        await sql`INSERT INTO wallet_challenges (id, user_uid, address, message, expires_at) VALUES (${id}, ${uid}, ${address}, ${message}, NOW() + INTERVAL '5 minutes')`
        return ok({ challengeId: id, message }, 201)
      }

      if (url.pathname === '/api/wallet/verify' && request.method === 'POST') {
        const body = await readBody(request)
        const challengeId = typeof body.challengeId === 'string' ? body.challengeId : ''
        const address = typeof body.address === 'string' ? body.address.trim() : ''
        const signature = typeof body.signature === 'string' ? body.signature : ''
        if (!challengeId || !address || signature.length < 40 || signature.length > 3000) return fail('The wallet proof is incomplete.', 400)
        const rows = await sql`SELECT message FROM wallet_challenges WHERE id = ${challengeId} AND user_uid = ${uid} AND address = ${address} AND used_at IS NULL AND expires_at > NOW() LIMIT 1`
        if (!rows.length) return fail('This verification request expired. Start again.', 400)
        let simpleSignature = signature
        try {
          if (signature.startsWith('smp')) {
            simpleSignature = signature.slice(3)
          } else if (signature.startsWith('ful')) {
            // Leather returns BIP-322 full signatures: a serialized to_sign
            // transaction. Extract its witness, then verify that witness
            // against our exact challenge with the BIP-322 verifier.
            const signedTx = Transaction.fromRaw(base64.decode(signature.slice(3)))
            if (signedTx.inputsLength !== 1) return fail('The wallet returned an unsupported signature format.', 400)
            const witness = signedTx.getInput(0).finalScriptWitness
            if (!witness?.length) return fail('The wallet returned an incomplete signature.', 400)
            simpleSignature = base64.encode(RawWitness.encode(witness))
          } else {
            // BIP-322 permits older signers to omit the `smp` prefix.
            simpleSignature = signature
          }
        } catch {
          return fail('The wallet returned a malformed signature.', 400)
        }
        const verified = BIP322.verify(rows[0].message, simpleSignature, address, 'signet')
        if (!verified) return fail('The wallet signature could not be verified.', 401)
        const consumed = await sql`UPDATE wallet_challenges SET used_at = NOW() WHERE id = ${challengeId} AND user_uid = ${uid} AND address = ${address} AND used_at IS NULL AND expires_at > NOW() RETURNING id`
        if (!consumed.length) return fail('This verification request has already been used.', 409)
        await sql`INSERT INTO bitcoin_wallets (user_uid, address, network) VALUES (${uid}, ${address}, 'signet') ON CONFLICT (user_uid) DO UPDATE SET address = EXCLUDED.address, network = 'signet', linked_at = NOW()`
        return ok({ address, network: 'signet' })
      }

      if (url.pathname === '/api/wallet' && request.method === 'DELETE') {
        await sql`DELETE FROM bitcoin_wallets WHERE user_uid = ${uid}`
        return ok({ wallet: null })
      }

      return fail('Not found.', 404)
    } catch (error) {
      if (error instanceof SyntaxError) return fail('The request body is not valid JSON.', 400)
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

async function readBody(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 8_192) throw new SyntaxError('Request is too large')
  const raw = await request.text()
  if (raw.length > 8_192) throw new SyntaxError('Request is too large')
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
  return { id: row.id, memberId: row.member_id, memberName: row.member_name, amountXof: Number(row.amount_xof), note: row.note, createdAt: row.created_at }
}
function ok(body: unknown, status = 200) { return Response.json(body, { status, headers: jsonHeaders }) }
function fail(error: string, status: number) { return Response.json({ error }, { status, headers: jsonHeaders }) }
