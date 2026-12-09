import {
  mysqlTable,
  varchar,
  text,
  mediumtext,
  int,
  boolean,
  datetime,
  customType,
} from 'drizzle-orm/mysql-core'

// Works on MySQL and MariaDB. Long-text columns can't have DB-level defaults in MySQL,
// so their defaults are applied by Drizzle on insert ($defaultFn).

// MariaDB stores JSON as LONGTEXT and returns it as a string; MySQL returns parsed objects.
const jsonCol = <T>(name: string) =>
  customType<{ data: T; driverData: string }>({
    dataType: () => 'json',
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => (typeof value === 'string' ? JSON.parse(value) : value) as T,
  })(name)

const id = () => varchar('id', { length: 64 }).primaryKey()
const shortText = (name: string) => varchar(name, { length: 255 })
const longText = (name: string) => text(name).notNull().$defaultFn(() => '')
const createdAt = (name = 'created_at') =>
  datetime(name, { mode: 'date', fsp: 3 }).notNull().$defaultFn(() => new Date())

// ── Services ──────────────────────────────────────────────────────

export const services = mysqlTable('services', {
  id: id(),
  number: varchar('number', { length: 10 }).notNull(),
  title: text('title').notNull(),
  shortDescription: longText('short_description'),
  longDescription: longText('long_description'),
  icon: shortText('icon').notNull().default('Sparkles'),
  image: text('image'),
  enabled: boolean('enabled').notNull().default(true),
  order: int('sort_order').notNull().default(0),
})

// ── Portfolio ─────────────────────────────────────────────────────

export const portfolio = mysqlTable('portfolio', {
  id: id(),
  title: text('title').notNull(),
  slug: shortText('slug').notNull().unique(),
  category: text('category').notNull(),
  client: text('client'),
  year: int('year').notNull(),
  shortDescription: longText('short_description'),
  longDescription: longText('long_description'),
  thumbnail: longText('thumbnail'),
  heroImage: longText('hero_image'),
  gallery: jsonCol<{ id: string; url: string; kind: 'image' | 'video'; caption?: string }[]>('gallery').notNull().$defaultFn(() => []),
  videoUrl: text('video_url'),
  youtubeUrl: text('youtube_url'),
  vimeoUrl: text('vimeo_url'),
  technologies: jsonCol<string[]>('technologies').notNull().$defaultFn(() => []),
  services: jsonCol<string[]>('services_used').notNull().$defaultFn(() => []),
  challenge: text('challenge'),
  solution: text('solution'),
  results: text('results'),
  websiteUrl: text('website_url'),
  githubUrl: text('github_url'),
  caseStudyUrl: text('case_study_url'),
  featured: boolean('featured').notNull().default(false),
  published: boolean('published').notNull().default(false),
  order: int('sort_order').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: createdAt('updated_at'),
})

// ── Team ──────────────────────────────────────────────────────────

export const team = mysqlTable('team', {
  id: id(),
  name: text('name').notNull(),
  role: longText('role'),
  department: longText('department'),
  bio: longText('bio'),
  avatar: text('avatar'),
  social: jsonCol<{ linkedin?: string; twitter?: string; github?: string; website?: string }>('social').notNull().$defaultFn(() => ({})),
  featured: boolean('featured').notNull().default(false),
  published: boolean('published').notNull().default(true),
  order: int('sort_order').notNull().default(0),
})

// ── Testimonials ──────────────────────────────────────────────────

export const testimonials = mysqlTable('testimonials', {
  id: id(),
  name: text('name').notNull(),
  role: longText('role'),
  company: longText('company'),
  avatar: text('avatar'),
  quote: longText('quote'),
  rating: int('rating').notNull().default(5),
  published: boolean('published').notNull().default(true),
  featured: boolean('featured').notNull().default(false),
  order: int('sort_order').notNull().default(0),
})

// ── Blog ──────────────────────────────────────────────────────────

export const blogPosts = mysqlTable('blog_posts', {
  id: id(),
  title: text('title').notNull(),
  slug: shortText('slug').notNull().unique(),
  excerpt: longText('excerpt'),
  content: mediumtext('content').notNull().$defaultFn(() => ''),
  coverImage: longText('cover_image'),
  author: shortText('author').notNull().default('Phantom Surge Studios'),
  category: shortText('category').notNull().default('Studio Notes'),
  tags: jsonCol<string[]>('tags').notNull().$defaultFn(() => []),
  publishedDate: createdAt('published_date'),
  readingTime: int('reading_time').notNull().default(1),
  featured: boolean('featured').notNull().default(false),
  published: boolean('published').notNull().default(false),
})

// ── Contact Messages ──────────────────────────────────────────────

export const contactMessages = mysqlTable('contact_messages', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  company: text('company'),
  projectType: text('project_type').notNull(),
  budget: text('budget').notNull(),
  message: text('message').notNull(),
  status: shortText('status').notNull().default('new'),
  createdAt: createdAt(),
})

// ── Admin Users ───────────────────────────────────────────────────

export const adminUsers = mysqlTable('admin_users', {
  id: id(),
  name: text('name').notNull(),
  email: shortText('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: shortText('role').notNull().default('editor'),
  avatar: text('avatar'),
  createdAt: createdAt(),
})

// ── Site Settings (singleton — always one row, id = 'default') ───

export const siteSettings = mysqlTable('site_settings', {
  id: varchar('id', { length: 64 }).primaryKey().default('default'),
  data: jsonCol<Record<string, unknown>>('data').notNull(),
  updatedAt: createdAt('updated_at'),
})

// ── Theme Settings (singleton — always one row, id = 'default') ──

export const themeSettings = mysqlTable('theme_settings', {
  id: varchar('id', { length: 64 }).primaryKey().default('default'),
  data: jsonCol<Record<string, unknown>>('data').notNull(),
  updatedAt: createdAt('updated_at'),
})
