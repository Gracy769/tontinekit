import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('Set DATABASE_URL to the pooled Neon connection string before applying migrations.')
}

const migration = await readFile(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8')
const sql = neon(connectionString)
const statements = migration.split(';').map((statement) => statement.trim()).filter(Boolean)

for (const statement of statements) {
  await sql.query(statement)
}

process.stdout.write(`Applied ${statements.length} migration statements successfully.\n`)
