import { readFile } from 'node:fs/promises'
import { neon } from '@neondatabase/serverless'

const localVars = await readFile('.dev.vars', 'utf8').catch(() => '')
const localDatabaseUrl = localVars.match(/^DATABASE_URL\s*=\s*(.+)\s*$/m)?.[1]?.trim().replace(/^(['"])(.*)\1$/, '$2')
const connectionString = process.env.DATABASE_URL ?? localDatabaseUrl
if (!connectionString || !new URL(connectionString).hostname.startsWith('ep-sweet-pine-b36qbch4')) throw new Error('Refusing to baseline anything except the dedicated TontineKit Neon database.')
const sql = neon(connectionString)
const state = await sql`SELECT to_regclass('public.circles') AS circles, to_regclass('public.circle_cycles') AS cycles, to_regclass('public.circle_rule_versions') AS rules, to_regclass('public.contribution_evidence') AS evidence, to_regclass('public.tontinekit_schema_migrations') AS history`
if (!state[0].circles || !state[0].cycles || !state[0].rules || !state[0].evidence) throw new Error('Existing tables do not match the expected TontineKit schema; no migration history was changed.')
if (state[0].history) throw new Error('Migration history already exists; use npm run db:migrate instead.')
await sql`CREATE TABLE tontinekit_schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`
for (const name of ['0001_initial.sql', '0002_circle_participation.sql', '0003_round_tools.sql', '0004_cycle_snapshot.sql']) await sql`INSERT INTO tontinekit_schema_migrations(name) VALUES (${name})`
process.stdout.write('Recorded the verified existing TontineKit baseline through migration 0004. Run npm run db:migrate to apply later migrations.\n')
