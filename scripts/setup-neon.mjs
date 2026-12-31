#!/usr/bin/env node
/**
 * Initialize a Neon PostgreSQL database with TRIVIA 9JA + Chess Arena schema & seed bank.
 * Usage: DATABASE_URL="postgresql://..." npm run db:setup
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')

function cleanEnvUrl(raw) {
  if (!raw) return ''
  return raw.trim().replace(/^[A-Z0-9_]+=/, '').replace(/^['"]|['"]$/g, '')
}

const connectionString = cleanEnvUrl(process.env.DATABASE_URL)
if (!connectionString) {
  console.error('Error: DATABASE_URL is required.')
  process.exit(1)
}

const useSsl = !/localhost|127\.0\.0\.1/.test(connectionString)
const client = new pg.Client({
  connectionString,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
})

try {
  await client.connect()
  console.log('Connected to PostgreSQL.')

  const schemaSql = fs.readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8')
  await client.query(schemaSql)
  console.log('Applied db/schema.sql')

  const seedPath = path.join(root, 'db', 'seed.sql')
  if (fs.existsSync(seedPath)) {
    const seedSql = fs.readFileSync(seedPath, 'utf8')
    await client.query(seedSql)
    const { rows } = await client.query('SELECT mode, count(*)::int AS total FROM questions WHERE active = true GROUP BY mode ORDER BY mode')
    console.log('Applied db/seed.sql. Active question counts:', rows)
  }

  console.log('Neon database setup complete.')
} finally {
  await client.end()
}
