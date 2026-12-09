/**
 * One-time copy of all content from the old Postgres (Neon) database into MySQL.
 *
 *   SOURCE_DATABASE_URL=postgres://...  TARGET_DATABASE_URL=mysql://...  npx tsx server/db/copy-from-postgres.ts
 *
 * Creates the tables in the target from server/db/migrations, copies every row, then reads
 * everything back and compares it with the source. The source is only read, never changed.
 * Refuses to touch a target that already has these tables unless --replace is passed.
 */
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import mysql from 'mysql2/promise'

const TABLES = [
  'admin_users',
  'site_settings',
  'theme_settings',
  'services',
  'portfolio',
  'team',
  'testimonials',
  'blog_posts',
  'contact_messages',
]

const JSON_COLUMNS = new Set(['gallery', 'technologies', 'services_used', 'social', 'tags', 'data'])
const DATE_COLUMNS = new Set(['created_at', 'updated_at', 'published_date'])
const BOOL_COLUMNS = new Set(['enabled', 'featured', 'published'])

type Row = Record<string, unknown>

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`${name} must be set`)
  return value
}

function migrationStatements(): string[] {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations')
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .flatMap((f) => readFileSync(path.join(dir, f), 'utf8').split('--> statement-breakpoint'))
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.startsWith('CREATE TABLE') ? s.replace(/\);?$/, ') DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci') : s))
}

function toTarget(column: string, value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (JSON_COLUMNS.has(column)) return JSON.stringify(value)
  if (DATE_COLUMNS.has(column)) return new Date(value as string)
  return value
}

/** MySQL reorders JSON object keys on storage, so compare with keys sorted. */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, sortKeys((value as Row)[k])]))
  }
  return value
}

/** Normalises a row from either database so the two can be compared. */
function normalise(row: Row): Row {
  const out: Row = {}
  for (const column of Object.keys(row).sort()) {
    const value = row[column]
    if (value === null || value === undefined) out[column] = null
    else if (JSON_COLUMNS.has(column)) out[column] = sortKeys(typeof value === 'string' ? JSON.parse(value) : value)
    else if (DATE_COLUMNS.has(column)) out[column] = new Date(value as string).toISOString()
    else if (BOOL_COLUMNS.has(column)) out[column] = Boolean(value)
    else out[column] = value
  }
  return out
}

async function main() {
  const replace = process.argv.includes('--replace')
  const source = new pg.Client({ connectionString: requireEnv('SOURCE_DATABASE_URL') })
  const target = await mysql.createConnection({ uri: requireEnv('TARGET_DATABASE_URL'), timezone: 'Z', charset: 'utf8mb4' })
  await source.connect()

  try {
    const [variant] = (await target.query('SELECT VERSION() AS v')) as [Row[], unknown]
    console.log(`Target server: ${variant[0].v}`)

    const [existing] = (await target.query(
      `SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN (?)`,
      [TABLES],
    )) as [Row[], unknown]
    if (existing.length > 0) {
      if (!replace) {
        throw new Error(`Target already has tables (${existing.map((r) => r.t).join(', ')}). Re-run with --replace to drop and recreate them.`)
      }
      for (const table of TABLES) await target.query(`DROP TABLE IF EXISTS \`${table}\``)
      console.log('Dropped existing tables in target.')
    }

    for (const statement of migrationStatements()) await target.query(statement)
    console.log(`Created ${TABLES.length} tables.`)

    let mismatches = 0
    for (const table of TABLES) {
      const { rows } = await source.query<Row>(`SELECT * FROM "${table}" ORDER BY id`)
      if (rows.length > 0) {
        const columns = Object.keys(rows[0])
        const values = rows.map((row) => columns.map((c) => toTarget(c, row[c])))
        const columnList = columns.map((c) => `\`${c}\``).join(', ')
        for (let i = 0; i < values.length; i += 100) {
          await target.query(`INSERT INTO \`${table}\` (${columnList}) VALUES ?`, [values.slice(i, i + 100)])
        }
      }

      const [copied] = (await target.query(`SELECT * FROM \`${table}\` ORDER BY id`)) as [Row[], unknown]
      const sourceById = new Map(rows.map((r) => [String(r.id), JSON.stringify(normalise(r))]))
      const bad = copied.filter((r) => sourceById.get(String(r.id)) !== JSON.stringify(normalise(r)))
      const ok = copied.length === rows.length && bad.length === 0
      if (!ok) mismatches++
      console.log(`${ok ? 'OK  ' : 'FAIL'} ${table}: ${rows.length} in source, ${copied.length} copied${bad.length ? `, ${bad.length} differ (ids: ${bad.map((r) => r.id).join(', ')})` : ''}`)
    }

    if (mismatches > 0) throw new Error(`${mismatches} table(s) did not copy cleanly.`)
    console.log('All tables copied and verified.')
  } finally {
    await source.end()
    await target.end()
  }
}

main().catch((err) => {
  console.error('Copy failed:', err instanceof Error ? err.message : err)
  process.exit(1)
})
