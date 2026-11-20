import { readFile } from 'node:fs/promises'

function parse(text) {
  return Object.fromEntries(text.split(/\r?\n/).map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)).filter(Boolean).map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')]))
}
const [configText, credentialsText] = await Promise.all([readFile('.env.local', 'utf8'), readFile('DEMO_CREDENTIALS.local.txt', 'utf8')])
const config = parse(configText)
const email = credentialsText.match(/^Email: (.+)$/m)?.[1]
const password = credentialsText.match(/^Password: (.+)$/m)?.[1]
const memberEmail = credentialsText.match(/^Email: (member\.demo@tontinekit\.app)$/m)?.[1]
const memberPassword = credentialsText.match(/^Member demo password: (.+)$/m)?.[1]
const inviteUrl = Array.from(credentialsText.matchAll(/^Pending invite URL \(7 days\): (.+)$/gm)).at(-1)?.[1]
const token = inviteUrl?.match(/\/join\/([A-Za-z0-9_-]+)$/)?.[1]
if (!email || !password || !memberEmail || !memberPassword || !token || config.VITE_FIREBASE_PROJECT_ID !== 'tontinekit') throw new Error('Dedicated TontineKit demo setup was not found.')
const authResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(config.VITE_FIREBASE_API_KEY)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) })
if (!authResponse.ok) throw new Error('Firebase demo sign-in check failed.')
const { idToken } = await authResponse.json()
const root = 'https://tontinekit.graceperez769.workers.dev/api'
for (const path of ['/judge', '/security', '/impact']) {
  const response = await fetch(`https://tontinekit.graceperez769.workers.dev${path}`)
  if (!response.ok) throw new Error(`Submission page did not respond at ${path} (${response.status}).`)
}
const headers = { authorization: `Bearer ${idToken}` }
for (const path of ['/groups', '/analytics', '/reports/contributions']) {
  const response = await fetch(`${root}${path}`, { headers })
  if (!response.ok) throw new Error(`Demo API smoke check failed at ${path} (${response.status}).`)
  const result = await response.json()
  if (path === '/groups' && result.groups.length !== 3) throw new Error('Demo data check did not find its three circles.')
  if (path === '/analytics' && result.circles.length !== 3) throw new Error('Analytics did not find the three demo circles.')
  if (path === '/reports/contributions' && result.contributions.length < 20) throw new Error('Reports did not find enough seeded contribution entries.')
}
const groupId = (await (await fetch(`${root}/groups`, { headers })).json()).groups[0].id
for (const path of [`/groups/${groupId}/cycles`, `/groups/${groupId}/rules`, `/groups/${groupId}/audit`, `/groups/${groupId}/forecast`]) {
  const response = await fetch(`${root}${path}`, { headers })
  if (!response.ok) throw new Error(`New demo feature API failed at ${path} (${response.status}).`)
  if (path.endsWith('/cycles')) {
    const { cycles } = await response.json()
    if (!cycles.length || !Array.isArray(cycles[0].signetReceipts)) throw new Error('Cycle response is missing Signet payout receipt records.')
  }
}
const writeProbe = await fetch(`${root}/groups`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: '{}' })
if (writeProbe.status !== 403) throw new Error('Public judge account is not read-only at the Worker API.')
const reports = await (await fetch(`${root}/reports/contributions`, { headers })).json()
if (!reports.contributions.length) throw new Error('Demo ledger unexpectedly has no contribution records.')
const evidenceResponse = await fetch(`${root}/contributions/${reports.contributions[0].id}/evidence`, { headers })
if (!evidenceResponse.ok) throw new Error('Private evidence API did not respond successfully.')
const invitationResponse = await fetch(`${root}/invites/${encodeURIComponent(token)}`)
if (!invitationResponse.ok) throw new Error('The seeded invite link is not available.')
const memberResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(config.VITE_FIREBASE_API_KEY)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: memberEmail, password: memberPassword, returnSecureToken: true }) })
if (!memberResponse.ok) throw new Error('Member demo sign-in check failed.')
const memberAuth = await memberResponse.json()
const memberCirclesResponse = await fetch(`${root}/member/circles`, { headers: { authorization: `Bearer ${memberAuth.idToken}` } })
if (!memberCirclesResponse.ok || !(await memberCirclesResponse.json()).circles.length) throw new Error('The linked member demo cannot see its circle.')
console.log('Demo organizer/member sign-ins, judge/security/impact pages, read-only guard, circles, analytics, ledger, cycle planner, Signet receipt fields, rules, audit, forecast, private evidence, and pending invitation all respond successfully.')
