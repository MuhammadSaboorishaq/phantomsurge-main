import { randomBytes } from 'node:crypto'
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'

// Lives outside the app folder: Hostinger deploys each version into a fresh directory.
export const UPLOADS_DIR = process.env.UPLOADS_DIR ?? path.join(homedir(), 'phantomsurge-uploads')
export const UPLOADS_URL_PREFIX = '/uploads/'

const SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,200}$/

const CONTENT_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
}

const EXT_BY_TYPE: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
}

export function contentTypeFor(name: string): string {
  return CONTENT_TYPES[path.extname(name).toLowerCase()] ?? 'application/octet-stream'
}

export function slugifyBase(name: string): string {
  const base = path.basename(name, path.extname(name))
  return base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'image'
}

export function extForType(contentType: string | null | undefined): string | undefined {
  return contentType ? EXT_BY_TYPE[contentType.split(';')[0].trim()] : undefined
}

export function makeFileName(originalName: string, contentType?: string): string {
  const ext = extForType(contentType) || path.extname(originalName).toLowerCase() || '.bin'
  return `${slugifyBase(originalName)}-${randomBytes(4).toString('hex')}${ext}`
}

export function isSafeName(name: string): boolean {
  return SAFE_NAME.test(name)
}

export function urlFor(name: string): string {
  return `${UPLOADS_URL_PREFIX}${name}`
}

export function nameFromUrl(url: string): string | null {
  if (!url.startsWith(UPLOADS_URL_PREFIX)) return null
  const name = url.slice(UPLOADS_URL_PREFIX.length)
  return isSafeName(name) ? name : null
}

export async function saveUpload(name: string, data: Uint8Array): Promise<string> {
  if (!isSafeName(name)) throw new Error(`Unsafe file name: ${name}`)
  await mkdir(UPLOADS_DIR, { recursive: true })
  await writeFile(path.join(UPLOADS_DIR, name), data)
  return urlFor(name)
}

export async function readUpload(name: string): Promise<Buffer | null> {
  if (!isSafeName(name)) return null
  try {
    return await readFile(path.join(UPLOADS_DIR, name))
  } catch {
    return null
  }
}

export async function uploadExists(name: string): Promise<boolean> {
  try {
    await stat(path.join(UPLOADS_DIR, name))
    return true
  } catch {
    return false
  }
}

export async function deleteUpload(name: string): Promise<boolean> {
  if (!isSafeName(name)) return false
  try {
    await unlink(path.join(UPLOADS_DIR, name))
    return true
  } catch {
    return false
  }
}

export async function listUploads(): Promise<{ name: string; modifiedAt: number }[]> {
  try {
    const names = (await readdir(UPLOADS_DIR)).filter(isSafeName)
    return Promise.all(
      names.map(async (name) => ({ name, modifiedAt: (await stat(path.join(UPLOADS_DIR, name))).mtimeMs })),
    )
  } catch {
    return []
  }
}
