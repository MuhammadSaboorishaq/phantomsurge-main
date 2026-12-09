import mysql from 'mysql2/promise'
import { drizzle } from 'drizzle-orm/mysql2'
import * as schema from './schema.js'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL must be set')

const pool = mysql.createPool({
  uri: connectionString,
  // Store and read DATETIME values as UTC.
  timezone: 'Z',
  connectionLimit: 5,
  enableKeepAlive: true,
})

export const db = drizzle(pool, { schema, mode: 'default' })
export { schema }
