import 'dotenv/config'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { secureHeaders } from 'hono/secure-headers'

import auth from './routes/auth'
import portfolio from './routes/portfolio'
import blog from './routes/blog'
import services from './routes/services'
import teamRoutes from './routes/team'
import testimonials from './routes/testimonials'
import contacts from './routes/contacts'
import settings from './routes/settings'
import upload from './routes/upload'
import bot from './routes/bot'
import { contentTypeFor, readUpload } from './lib/storage'
import { responseCache } from './lib/responseCache'

const app = new Hono()

// ── Global middleware ─────────────────────────────────────────────

app.use('*', logger())
app.use('*', secureHeaders({ referrerPolicy: 'strict-origin-when-cross-origin' }))
app.use(
  '/api/*',
  cors({
    origin: process.env.CORS_ORIGIN ?? '*',
    credentials: true,
  }),
)

// Log the underlying driver error (e.g. connection refused, access denied); Drizzle wraps it in `cause`.
app.onError((err, c) => {
  const cause = err.cause as { code?: string; message?: string } | undefined
  console.error(`[error] ${c.req.method} ${c.req.path}: ${err.message.split('\n')[0]}`, cause ? `| cause: ${cause.code ?? ''} ${cause.message ?? ''}` : '')
  return c.json({ error: 'Internal Server Error' }, 500)
})

app.use('/api/*', responseCache)

// ── API routes ────────────────────────────────────────────────────

app.route('/api/auth', auth)
app.route('/api/portfolio', portfolio)
app.route('/api/blog', blog)
app.route('/api/services', services)
app.route('/api/team', teamRoutes)
app.route('/api/testimonials', testimonials)
app.route('/api/contacts', contacts)
app.route('/api/settings', settings)
app.route('/api/upload', upload)
app.route('/api/bot', bot)

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// ── Uploaded media ────────────────────────────────────────────────

app.get('/uploads/:name', async (c) => {
  const name = c.req.param('name')
  const data = await readUpload(name)
  if (!data) return c.notFound()
  return c.body(new Uint8Array(data), 200, {
    'Content-Type': contentTypeFor(name),
    // File names are unique per upload, so they never change.
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  })
})

// ── Serve Vite build (production) ─────────────────────────────────

app.use(
  '/*',
  serveStatic({
    root: './dist',
    onFound: (_path, c) => {
      const path = c.req.path
      // Vite puts a content hash in every file name under /assets, so those never change.
      // HTML must be revalidated so new deploys show up; other public files (images, videos) get a day.
      c.header('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : path === '/' || path.endsWith('.html') ? 'no-cache' : 'public, max-age=86400')
    },
  }),
)

// SPA fallback — serve index.html for all non-API, non-static routes
app.get('*', serveStatic({ root: './dist', path: 'index.html', onFound: (_path, c) => c.header('Cache-Control', 'no-cache') }))

// ── Start ─────────────────────────────────────────────────────────

const port = Number(process.env.PORT) || 3000

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Server running on http://localhost:${info.port}`)
})
