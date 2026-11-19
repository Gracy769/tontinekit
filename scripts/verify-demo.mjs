import { readFile } from 'node:fs/promises'

function parse(text) {
  return Object.fromEntries(text.split(/\r?\n/).map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)).filter(Boolean).map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')]))
}
const [configText, credentialsText] = await Promise.all([readFile('.env.local', 'utf8'), readFile('DEMO_CREDENTIALS.local.txt', 'utf8')])
const config = parse(configText)
const email = credentialsText.match(/^Email: (.+)$/m)?.[1]
const password = credentialsText.match(/^Password: (.+)$/m)?.[1]
if (!email || !password || config.VITE_FIREBASE_PROJECT_ID !== 'tontinekit') throw new Error('Dedicated TontineKit demo setup was not found.')
const authResponse = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(config.VITE_FIREBASE_API_KEY)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }) })
if (!authResponse.ok) throw new Error('Firebase demo sign-in check failed.')
const { idToken } = await authResponse.json()
const root = 'https://tontinekit.graceperez769.workers.dev/api'
const headers = { authorization: `Bearer ${idToken}` }
for (const path of ['/groups', '/analytics', '/reports/contributions']) {
  const response = await fetch(`${root}${path}`, { headers })
  if (!response.ok) throw new Error(`Demo API smoke check failed at ${path} (${response.status}).`)
  const result = await response.json()
  if (path === '/groups' && result.groups.length !== 3) throw new Error('Demo data check did not find its three circles.')
  if (path === '/analytics' && result.circles.length !== 3) throw new Error('Analytics did not find the three demo circles.')
  if (path === '/reports/contributions' && result.contributions.length < 20) throw new Error('Reports did not find enough seeded contribution entries.')
}
console.log('Demo Firebase sign-in, three circles, analytics, and seeded report records all respond successfully.')
