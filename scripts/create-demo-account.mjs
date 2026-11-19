import { readFile, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

function env(path) {
  return readFile(path, 'utf8').then((text) => Object.fromEntries(text.split(/\r?\n/).map((line) => line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)).filter(Boolean).map(([, key, value]) => [key, value.replace(/^(['"])(.*)\1$/, '$2')])))
}

const [client, worker] = await Promise.all([env('.env.local'), env('.dev.vars')])
if (client.VITE_FIREBASE_PROJECT_ID !== 'tontinekit') throw new Error('Refusing to create the demo user: Firebase project is not the dedicated tontinekit project.')
const databaseUrl = worker.DATABASE_URL
if (!databaseUrl || !new URL(databaseUrl).hostname.startsWith('ep-sweet-pine-b36qbch4')) throw new Error('Refusing to write demo records: Neon connection is not the dedicated TontineKit database.')
if (!client.VITE_FIREBASE_API_KEY) throw new Error('Firebase web API key is missing from .env.local.')

const password = `TkDemo-${randomBytes(12).toString('base64url')}!9a`
const email = 'demo@tontinekit.app'
const signup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(client.VITE_FIREBASE_API_KEY)}`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
})
const auth = await signup.json()
if (!signup.ok) throw new Error(`Firebase demo account creation failed: ${auth.error?.message ?? signup.status}`)
const sql = neon(databaseUrl)
const uid = auth.localId

const circleDefs = [
  { name: 'Dakar Market Savings', amount: 5000, frequency: 'monthly', memberNames: ['Awa Diop', 'Mariama Fall', 'Fatou Ndiaye', 'Ibrahima Ba', 'Khady Sarr'], months: 6 },
  { name: 'Family Goal Fund', amount: 10000, frequency: 'monthly', memberNames: ['Moussa Diallo', 'Aminata Cissé', 'Ousmane Kane', 'Sokhna Seck'], months: 5 },
  { name: 'Campus Weekly Circle', amount: 2500, frequency: 'weekly', memberNames: ['Mame Faye', 'Cheikh Sow', 'Astou Gueye', 'Alioune Diouf'], months: 3 },
]

try {
  for (const [circleIndex, circle] of circleDefs.entries()) {
    const created = await sql`INSERT INTO circles (owner_uid, name, contribution_xof, frequency) VALUES (${uid}, ${circle.name}, ${circle.amount}, ${circle.frequency}) RETURNING id`
    const groupId = created[0].id
    const members = []
    for (const name of circle.memberNames) {
      const rows = await sql`INSERT INTO circle_members (group_id, display_name) VALUES (${groupId}, ${name}) RETURNING id`
      members.push(rows[0].id)
    }
    for (let month = circle.months - 1; month >= 0; month--) {
      for (const [memberIndex, memberId] of members.entries()) {
        if ((month + memberIndex + circleIndex) % 7 === 6) continue
        const extra = ((month + memberIndex) % 3) * 500
        const note = month === 0 ? 'November round' : `Monthly round ${circle.months - month}`
        await sql`INSERT INTO contributions (group_id, member_id, amount_xof, note, created_by, created_at) VALUES (${groupId}, ${memberId}, ${circle.amount + extra}, ${note}, ${uid}, date_trunc('month', now()) - (${month}::int * interval '1 month') + interval '12 days' + (${memberIndex}::int * interval '1 hour'))`
      }
    }
  }
} catch (error) {
  await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${encodeURIComponent(client.VITE_FIREBASE_API_KEY)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: auth.idToken }) }).catch(() => {})
  throw error
}

await writeFile('DEMO_CREDENTIALS.local.txt', `TontineKit demo account\nEmail: ${email}\nPassword: ${password}\nFirebase project: tontinekit\n\nThis account contains fictional sample circles, members, and contribution records. Keep this file private.\n`, { flag: 'wx' })
console.log('Demo Firebase user and sample records created for the dedicated TontineKit projects. Credentials saved privately to DEMO_CREDENTIALS.local.txt.')
