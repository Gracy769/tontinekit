import { readFile, readdir } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

const localVars = await readFile('.dev.vars', 'utf8').catch(() => '')
const localDatabaseUrl = localVars.match(/^DATABASE_URL\s*=\s*(.+)\s*$/m)?.[1]?.trim().replace(/^(['"])(.*)\1$/, '$2')
const connectionString = process.env.DATABASE_URL ?? localDatabaseUrl
if (!connectionString) {
  throw new Error('Set DATABASE_URL to the pooled Neon connection string before applying migrations.')
}
if (!new URL(connectionString).hostname.startsWith('ep-sweet-pine-b36qbch4')) {
  throw new Error('Refusing to apply migrations outside the dedicated TontineKit Neon project.')
}

const sql = neon(connectionString)
const existingCircles = await sql`SELECT to_regclass('public.circles') AS table_name`
const existingHistory = await sql`SELECT to_regclass('public.tontinekit_schema_migrations') AS table_name`
if (existingCircles[0]?.table_name && !existingHistory[0]?.table_name) {
  throw new Error('This database already has TontineKit tables but no migration history. Verify its schema and baseline the previously applied migrations before applying new files.')
}
await sql`CREATE TABLE IF NOT EXISTS tontinekit_schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`
const migrationDir = new URL('../migrations/', import.meta.url)
const migrations = (await readdir(migrationDir)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort()
let applied = 0
for (const file of migrations) {
  const alreadyApplied = await sql`SELECT 1 FROM tontinekit_schema_migrations WHERE name = ${file} LIMIT 1`
  if (alreadyApplied.length) continue
  const migration = await readFile(new URL(file, migrationDir), 'utf8')
  const statements = migration.split(';').map((statement) => statement.trim()).filter(Boolean)
  for (const [index, statement] of statements.entries()) {
    try { await sql.query(statement) }
    catch (error) { throw new Error(`Migration ${file}, statement ${index + 1} failed.`, { cause: error }) }
    applied++
  }
  await sql`INSERT INTO tontinekit_schema_migrations(name) VALUES (${file})`
}
process.stdout.write(`Checked ${migrations.length} migrations; applied ${applied} new statements successfully.\n`)
