import { readFile, writeFile } from 'node:fs/promises'
import { randomBytes, createHash } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

const readEnv = async (file) => Object.fromEntries((await readFile(file, 'utf8')).split(/\r?\n/).map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)).filter(Boolean).map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')]))
const [client, worker, credentials] = await Promise.all([readEnv('.env.local'), readEnv('.dev.vars'), readFile('DEMO_CREDENTIALS.local.txt', 'utf8')])
const baseCredentials = credentials.split(/\n\nMember demo account\b/)[0].trimEnd()
if (client.VITE_FIREBASE_PROJECT_ID !== 'tontinekit' || !worker.DATABASE_URL || !new URL(worker.DATABASE_URL).hostname.startsWith('ep-sweet-pine-b36qbch4')) throw new Error('Refusing to enrich demo data outside the dedicated TontineKit Firebase and Neon projects.')
const apiKey = client.VITE_FIREBASE_API_KEY
const ownerEmail = credentials.match(/^Email: (.+)$/m)?.[1]; const ownerPassword = credentials.match(/^Password: (.+)$/m)?.[1]
if (!apiKey || !ownerEmail || !ownerPassword) throw new Error('Existing demo owner credentials are missing.')
async function auth(action, body) { const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(apiKey)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, returnSecureToken: true }) }); const result = await response.json(); if (!response.ok) throw new Error(`Firebase ${action}: ${result.error?.message ?? response.status}`); return result }
const owner = await auth('signInWithPassword', { email: ownerEmail, password: ownerPassword })
const memberEmail = 'member.demo@tontinekit.app'
let memberPassword = credentials.match(/^Member demo password: (.+)$/m)?.[1]
let member
if (memberPassword) member = await auth('signInWithPassword', { email: memberEmail, password: memberPassword })
else {
  memberPassword = `TkMember-${randomBytes(12).toString('base64url')}!7b`
  member = await auth('signUp', { email: memberEmail, password: memberPassword, displayName: 'Awa Diop' })
}
const guestEmail = 'guest.demo@tontinekit.app'
let guestPassword = credentials.match(/^Guest demo password: (.+)$/m)?.[1]
let guest
if (guestPassword) guest = await auth('signInWithPassword', { email: guestEmail, password: guestPassword })
else { guestPassword = `TkGuest-${randomBytes(12).toString('base64url')}!5c`; guest = await auth('signUp', { email: guestEmail, password: guestPassword, displayName: 'Mariama Fall' }) }
const sql = neon(worker.DATABASE_URL); const ownerUid = owner.localId; const memberUid = member.localId
const circles = await sql`SELECT id, name, contribution_xof, frequency, due_day FROM circles WHERE owner_uid = ${ownerUid} ORDER BY created_at`
if (circles.length !== 3) throw new Error('Expected the three seeded demo circles.')
const first = circles.find((c) => c.name === 'Dakar Market Savings'); const second = circles.find((c) => c.name === 'Family Goal Fund'); const weekly = circles.find((c) => c.name === 'Campus Weekly Circle')
await sql`UPDATE circles SET due_day = 5 WHERE id = ${first.id}`
await sql`UPDATE circles SET due_day = 15 WHERE id = ${second.id}`
await sql`UPDATE circles SET due_day = 5 WHERE id = ${weekly.id}`
for (const circle of circles) {
  const dueDay = circle.id === first.id ? 5 : circle.id === second.id ? 15 : 5
  const memberCount = Number((await sql`SELECT COUNT(*)::int AS count FROM circle_members WHERE group_id = ${circle.id}`)[0].count)
  if (circle.frequency === 'monthly') {
    for (let offset = -2; offset <= 6; offset++) { const now = new Date(); const due = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, dueDay)); const dueDate = due.toISOString().slice(0, 10); const payout = new Date(due); payout.setUTCDate(payout.getUTCDate() + 3); await sql`INSERT INTO circle_cycles(group_id, due_date, payout_date, planned_contribution_xof, planned_member_count) VALUES (${circle.id}, ${dueDate}::date, ${payout.toISOString().slice(0, 10)}::date, ${circle.contribution_xof}, ${memberCount}) ON CONFLICT(group_id, due_date) DO NOTHING` }
  }
}
{
  const now = new Date(); const weekday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); const ahead = (5 - weekday.getUTCDay() + 7) % 7; weekday.setUTCDate(weekday.getUTCDate() + ahead)
  const memberCount = Number((await sql`SELECT COUNT(*)::int AS count FROM circle_members WHERE group_id = ${weekly.id}`)[0].count)
  for (let offset = -4; offset <= 12; offset++) { const due = new Date(weekday); due.setUTCDate(due.getUTCDate() + offset * 7); const payout = new Date(due); payout.setUTCDate(payout.getUTCDate() + 3); await sql`INSERT INTO circle_cycles(group_id, due_date, payout_date, planned_contribution_xof, planned_member_count) VALUES (${weekly.id}, ${due.toISOString().slice(0, 10)}::date, ${payout.toISOString().slice(0, 10)}::date, ${weekly.contribution_xof}, ${memberCount}) ON CONFLICT(group_id, due_date) DO NOTHING` }
}
for (const circle of circles) {
  const members = await sql`SELECT id, display_name FROM circle_members WHERE group_id = ${circle.id} ORDER BY created_at`
  for (const [index, m] of members.entries()) await sql`UPDATE circle_members SET payout_position = ${index + 1} WHERE id = ${m.id}`
  await sql`INSERT INTO circle_rule_versions(group_id, contribution_xof, frequency, due_day, payout_order, rules, actor_uid) SELECT ${circle.id}, contribution_xof, frequency, due_day, ${JSON.stringify(members.map((m) => m.id))}::jsonb, ${'Fictional demo agreement. Contributions are recorded in XOF and reviewed by the organizer.'}, ${ownerUid} FROM circles WHERE id = ${circle.id} AND NOT EXISTS (SELECT 1 FROM circle_rule_versions WHERE group_id = ${circle.id} AND rules LIKE 'Fictional demo agreement.%')`
}
const firstMembers = await sql`SELECT id, display_name FROM circle_members WHERE group_id = ${first.id} ORDER BY created_at`
const awa = firstMembers.find((m) => m.display_name === 'Awa Diop'); const mariama = firstMembers.find((m) => m.display_name === 'Mariama Fall')
if (!awa || !mariama) throw new Error('Expected demo members were not found.')
await sql`UPDATE circle_members SET user_uid = ${memberUid} WHERE id = ${awa.id} AND (user_uid IS NULL OR user_uid = ${memberUid})`
const confirmed = await sql`SELECT id, amount_xof, note, cycle_id, created_at FROM contributions WHERE group_id = ${first.id} AND member_id = ${awa.id} ORDER BY created_at DESC LIMIT 1`
if (confirmed.length) {
  await sql`UPDATE contributions SET confirmed_at = COALESCE(confirmed_at, NOW()), confirmed_by_uid = ${memberUid} WHERE id = ${confirmed[0].id}`
  await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) SELECT ${first.id}, ${memberUid}, ${awa.id}, ${confirmed[0].id}, 'contribution.confirmed', ${JSON.stringify({ amountXof: Number(confirmed[0].amount_xof), seededDemo: true })}::jsonb WHERE NOT EXISTS (SELECT 1 FROM circle_audit_events WHERE contribution_id = ${confirmed[0].id} AND event_type = 'contribution.confirmed')`
}
const inviteToken = randomBytes(32).toString('base64url'); const tokenHash = createHash('sha256').update(inviteToken).digest('hex')
await sql`UPDATE circle_invites SET expires_at = NOW() WHERE member_id = ${mariama.id} AND accepted_at IS NULL AND expires_at > NOW()`
await sql`INSERT INTO circle_invites(group_id, member_id, token_hash, created_by, expires_at) VALUES (${first.id}, ${mariama.id}, ${tokenHash}, ${ownerUid}, NOW() + INTERVAL '7 days')`
await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${first.id}, ${ownerUid}, ${mariama.id}, 'member.invited', ${JSON.stringify({ memberName: mariama.display_name, seededDemo: true })}::jsonb)`

const cycles = await sql`SELECT id, due_date FROM circle_cycles WHERE group_id = ${first.id} ORDER BY due_date DESC LIMIT 3`
const currentCycle = cycles.find((c) => String(c.due_date).slice(0, 10) <= new Date().toISOString().slice(0, 10))
const pastWithEntries = await sql`SELECT cc.id, cc.due_date FROM circle_cycles cc WHERE cc.group_id = ${first.id} AND cc.due_date <= CURRENT_DATE AND (${currentCycle?.due_date ?? null}::date IS NULL OR cc.due_date < ${currentCycle?.due_date ?? null}::date) AND EXISTS (SELECT 1 FROM contributions c WHERE c.cycle_id = cc.id) ORDER BY cc.due_date DESC LIMIT 1`
if (currentCycle) {
  const arrearsMember = firstMembers.find((m) => m.id !== awa.id && m.id !== mariama.id) ?? firstMembers[0]
  let contribution = await sql`SELECT id, amount_xof, note FROM contributions WHERE group_id = ${first.id} AND cycle_id = ${currentCycle.id} AND member_id = ${arrearsMember.id} ORDER BY created_at DESC LIMIT 1`
  if (!contribution.length) contribution = await sql`INSERT INTO contributions(group_id, member_id, amount_xof, note, created_by, cycle_id) VALUES (${first.id}, ${arrearsMember.id}, 2500, 'November partial · demo', ${ownerUid}, ${currentCycle.id}) RETURNING id, amount_xof, note`
  if (!(await sql`SELECT id FROM circle_audit_events WHERE contribution_id = ${contribution[0].id} AND event_type = 'contribution.corrected' LIMIT 1`).length) {
    const before = { amountXof: Number(contribution[0].amount_xof), note: contribution[0].note }
    const after = { amountXof: Math.max(1, Number(contribution[0].amount_xof) - 500), note: 'Partial contribution · demo' }
    await sql`UPDATE contributions SET amount_xof = ${after.amountXof}, note = ${after.note}, confirmed_at = NULL, confirmed_by_uid = NULL WHERE id = ${contribution[0].id}`
    await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${first.id}, ${ownerUid}, ${arrearsMember.id}, ${contribution[0].id}, 'contribution.corrected', ${JSON.stringify({ before, after, reason: 'Demo correction to show preserved values and correction reason.' })}::jsonb)`
  }
  const awaEntry = await sql`SELECT id FROM contributions WHERE group_id = ${first.id} AND cycle_id = ${currentCycle.id} AND member_id = ${awa.id} LIMIT 1`
  if (!awaEntry.length) {
    const added = await sql`INSERT INTO contributions(group_id, member_id, amount_xof, note, created_by, cycle_id) VALUES (${first.id}, ${awa.id}, 5000, 'November contribution · awaiting member confirmation', ${ownerUid}, ${currentCycle.id}) RETURNING id`
    await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, contribution_id, event_type, details) VALUES (${first.id}, ${ownerUid}, ${awa.id}, ${added[0].id}, 'contribution.recorded', ${JSON.stringify({ amountXof: 5000, seededDemo: true })}::jsonb)`
  }
  await sql`INSERT INTO contribution_catchup_plans(group_id, cycle_id, member_id, plan, target_date, created_by) SELECT ${first.id}, ${currentCycle.id}, ${arrearsMember.id}, 'Agreed sample catch-up in two smaller contributions.', CURRENT_DATE + 7, ${ownerUid} WHERE NOT EXISTS (SELECT 1 FROM contribution_catchup_plans WHERE cycle_id = ${currentCycle.id} AND member_id = ${arrearsMember.id})`
  const payout = pastWithEntries[0] ? await sql`SELECT id FROM circle_cycles WHERE id = ${pastWithEntries[0].id} AND closed_at IS NOT NULL` : []
  if (!payout.length) {
    const payoutCycleId = pastWithEntries[0]?.id ?? currentCycle.id
    const recorded = await sql`SELECT COALESCE(SUM(amount_xof),0)::int AS total FROM contributions WHERE cycle_id = ${payoutCycleId}`
    const recipient = firstMembers[0]
    await sql`UPDATE circle_cycles SET closed_at = NOW(), payout_member_id = ${recipient.id}, payout_amount_xof = ${Math.max(1, Number(recorded[0].total))}, close_note = 'Fictional demo payout record; no payment was executed.' WHERE id = ${payoutCycleId}`
    await sql`INSERT INTO circle_audit_events(group_id, actor_uid, member_id, event_type, details) VALUES (${first.id}, ${ownerUid}, ${recipient.id}, 'cycle.closed', ${JSON.stringify({ cycleId: payoutCycleId, payoutAmountXof: Math.max(1, Number(recorded[0].total)), recordedXof: Number(recorded[0].total), seededDemo: true })}::jsonb)`
  }
  const evidenceSource = await sql`SELECT id FROM contributions WHERE group_id = ${first.id} AND cycle_id = ${currentCycle.id} ORDER BY created_at DESC LIMIT 1`
  if (evidenceSource.length) await sql`INSERT INTO contribution_evidence(group_id, contribution_id, private_note, size_bytes, created_by) SELECT ${first.id}, ${evidenceSource[0].id}, 'Fictional demo note: organizer reviewed a transfer reference; this is not settlement proof.', 0, ${ownerUid} WHERE NOT EXISTS (SELECT 1 FROM contribution_evidence WHERE contribution_id = ${evidenceSource[0].id})`
}
const invitationUrl = `https://tontinekit.graceperez769.workers.dev/join/${inviteToken}`
await writeFile('DEMO_CREDENTIALS.local.txt', `${baseCredentials}\n\nMember demo account\nEmail: ${memberEmail}\nMember demo password: ${memberPassword}\nGuest invitee demo account\nEmail: ${guestEmail}\nGuest demo password: ${guestPassword}\nPending invite URL (7 days): ${invitationUrl}\n\nAll circles, members, payment records, corrections, and attachments here are fictional.\n`, 'utf8')
console.log('Demo organizer/member data enriched in the dedicated TontineKit projects; the updated credentials and invite URL remain in the ignored local credentials file.')
