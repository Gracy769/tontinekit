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
const migrationDir = new URL('../migrations/', import.meta.url)
const migrations = (await readdir(migrationDir)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort()
let applied = 0
for (const file of migrations) {
  const migration = await readFile(new URL(file, migrationDir), 'utf8')
  const statements = migration.split(';').map((statement) => statement.trim()).filter(Boolean)
  for (const [index, statement] of statements.entries()) {
    try { await sql.query(statement) }
    catch (error) { throw new Error(`Migration ${file}, statement ${index + 1} failed.`, { cause: error }) }
    applied++
  }
}
process.stdout.write(`Applied ${migrations.length} migrations (${applied} statements) successfully.\n`)
