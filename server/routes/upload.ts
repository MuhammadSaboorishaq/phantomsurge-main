import { createHash } from 'node:crypto'
import path from 'node:path'
import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { requireAuth } from '../middleware/auth.js'
import { db, schema } from '../db/index.js'
import {
  deleteUpload,
  extForType,
  isSafeName,
  listUploads,
  makeFileName,
  nameFromUrl,
  saveUpload,
  slugifyBase,
  uploadExists,
  urlFor,
} from '../lib/storage.js'

const app = new Hono()

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
])

const MAX_SIZE = 10 * 1024 * 1024 // 10MB

const CONTENT_TABLES = [
  schema.portfolio,
  schema.blogPosts,
  schema.team,
  schema.testimonials,
  schema.services,
  schema.siteSettings,
  schema.themeSettings,
]

type ContentTable = (typeof CONTENT_TABLES)[number]
type Row = Record<string, unknown> & { id: string }

const BLOB_URL = /https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^\s"'()<>\\]+/gi
const UPLOAD_REF = /\/uploads\/([a-z0-9][a-z0-9._-]*)/g

async function loadRows(table: ContentTable): Promise<Row[]> {
  return (await db.select().from(table)) as Row[]
}

// The tables share an `id` text primary key; drizzle can't type an update across a union of tables.
async function updateRow(table: ContentTable, id: string, changes: Record<string, unknown>) {
  const t = table as typeof schema.team
  await db.update(t).set(changes as never).where(eq(t.id, id))
}

function replaceStrings(value: unknown, replace: (s: string) => string): unknown {
  if (typeof value === 'string') return replace(value)
  if (Array.isArray(value)) return value.map((v) => replaceStrings(v, replace))
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, replaceStrings(v, replace)]))
  }
  return value
}

app.post('/', requireAuth, async (c) => {
  const formData = await c.req.formData()
  const file = formData.get('file')
  const replaceUrl = formData.get('replaceUrl') as string | null

  if (!file || !(file instanceof File)) {
    return c.json({ error: 'No file provided' }, 400)
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return c.json({ error: 'File type not allowed. Accepted: PNG, JPG, WEBP, SVG, GIF' }, 400)
  }

  if (file.size > MAX_SIZE) {
    return c.json({ error: 'File too large (max 10MB)' }, 400)
  }

  const name = makeFileName(file.name, file.type)
  const url = await saveUpload(name, new Uint8Array(await file.arrayBuffer()))

  const replacedName = replaceUrl ? nameFromUrl(replaceUrl) : null
  if (replacedName) await deleteUpload(replacedName)

  return c.json({ url, key: name }, 201)
})

// ── Cleanup unreferenced uploads ─────────────────────────────────

const CLEANUP_GRACE_MS = 60 * 60 * 1000

app.post('/cleanup', requireAuth, async (c) => {
  const referenced = new Set<string>()
  for (const table of CONTENT_TABLES) {
    for (const row of await loadRows(table)) {
      for (const match of JSON.stringify(row).matchAll(UPLOAD_REF)) referenced.add(match[1])
    }
  }

  // Skip recent files: an upload may still be waiting for its form to be saved.
  const cutoff = Date.now() - CLEANUP_GRACE_MS
  let deleted = 0
  for (const file of await listUploads()) {
    if (referenced.has(file.name) || file.modifiedAt > cutoff) continue
    if (await deleteUpload(file.name)) deleted++
  }

  return c.json({ deleted, referenced: referenced.size })
})

// ── One-time migration: copy Vercel Blob images to local storage ──

function localNameForBlob(blobUrl: string, contentType: string | null): string {
  const pathname = decodeURIComponent(new URL(blobUrl).pathname)
  const ext = path.extname(pathname).toLowerCase() || extForType(contentType) || '.bin'
  const base = slugifyBase(pathname)
  const hash = createHash('sha1').update(blobUrl).digest('hex').slice(0, 8)
  return `${base}-${hash}${ext}`
}

async function copyBlob(blobUrl: string): Promise<{ url: string; copied: boolean }> {
  const guessed = localNameForBlob(blobUrl, null)
  if (isSafeName(guessed) && (await uploadExists(guessed))) return { url: urlFor(guessed), copied: false }

  const res = await fetch(blobUrl)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const name = localNameForBlob(blobUrl, res.headers.get('content-type'))
  const url = await saveUpload(name, new Uint8Array(await res.arrayBuffer()))
  return { url, copied: true }
}

app.post('/migrate-blob', requireAuth, async (c) => {
  const tables = await Promise.all(CONTENT_TABLES.map(async (table) => ({ table, rows: await loadRows(table) })))

  const blobUrls = new Set<string>()
  for (const { rows } of tables) {
    for (const row of rows) {
      for (const match of JSON.stringify(row).matchAll(BLOB_URL)) blobUrls.add(match[0])
    }
  }

  const mapping = new Map<string, string>()
  const failed: { url: string; error: string }[] = []
  let copied = 0
  const queue = [...blobUrls]
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        try {
          const result = await copyBlob(url)
          mapping.set(url, result.url)
          if (result.copied) copied++
        } catch (err) {
          failed.push({ url, error: err instanceof Error ? err.message : String(err) })
        }
      }
    }),
  )

  const replace = (s: string) => s.replace(BLOB_URL, (match) => mapping.get(match) ?? match)
  let rowsUpdated = 0
  for (const { table, rows } of tables) {
    for (const row of rows) {
      const changes: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(row)) {
        const next = replaceStrings(value, replace)
        if (JSON.stringify(next) !== JSON.stringify(value)) changes[key] = next
      }
      if (Object.keys(changes).length > 0) {
        await updateRow(table, row.id, changes)
        rowsUpdated++
      }
    }
  }

  return c.json({ found: blobUrls.size, copied, alreadyCopied: mapping.size - copied, failed, rowsUpdated })
})

export default app
