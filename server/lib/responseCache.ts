import { createMiddleware } from 'hono/factory'

/**
 * In-memory cache for public API reads, so repeat visitors don't hit the database.
 *
 * - Only GET requests without an Authorization header are cached (admin requests always go to the DB).
 * - Only 200 JSON responses are stored.
 * - Any successful write (POST/PATCH/PUT/DELETE) clears the whole cache, so edits show immediately.
 * - Entries also expire after TTL_MS as a safety net (e.g. if the DB is edited by hand).
 */

const TTL_MS = 10 * 60 * 1000
const MAX_ENTRIES = 300
const SKIP = new Set(['/api/health'])
// Public writes that don't change cached content.
const NO_INVALIDATE = new Set(['/api/contacts/submit', '/api/auth/login', '/api/auth/logout'])

type Entry = { body: string; contentType: string; expires: number }
const cache = new Map<string, Entry>()

export function clearResponseCache() {
  cache.clear()
}

export const responseCache = createMiddleware(async (c, next) => {
  const method = c.req.method
  const path = c.req.path

  if (method !== 'GET') {
    await next()
    if (method !== 'HEAD' && method !== 'OPTIONS' && c.res.status < 400 && !NO_INVALIDATE.has(path)) cache.clear()
    return
  }

  if (c.req.header('Authorization') || SKIP.has(path)) {
    await next()
    return
  }

  const url = new URL(c.req.url)
  const key = url.pathname + url.search
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) {
    return c.body(hit.body, 200, { 'Content-Type': hit.contentType, 'X-Cache': 'HIT' })
  }

  await next()

  const contentType = c.res.headers.get('Content-Type') ?? ''
  if (c.res.status !== 200 || !contentType.includes('application/json')) return

  const body = await c.res.clone().text()
  cache.delete(key)
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!)
  cache.set(key, { body, contentType, expires: Date.now() + TTL_MS })
  c.res.headers.set('X-Cache', 'MISS')
})
