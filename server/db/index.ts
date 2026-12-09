import net from 'node:net'
import mysql from 'mysql2/promise'
import { drizzle } from 'drizzle-orm/mysql2'
import * as schema from './schema.js'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error('DATABASE_URL must be set')

const { hostname, port } = new URL(connectionString)
// Hostinger's Remote MySQL allowlist only takes IPv4 addresses, but the server would otherwise
// connect over IPv6 and be refused. Force IPv4 for hostnames (not for IPs or localhost).
const forceIpv4 = !net.isIP(hostname) && hostname !== 'localhost'

const pool = mysql.createPool({
  uri: connectionString,
  // Store and read DATETIME values as UTC.
  timezone: 'Z',
  connectionLimit: 5,
  enableKeepAlive: true,
  ...(forceIpv4 && { stream: () => net.connect({ host: hostname, port: Number(port) || 3306, family: 4 }) }),
})

export const db = drizzle(pool, { schema, mode: 'default' })
export { schema }
