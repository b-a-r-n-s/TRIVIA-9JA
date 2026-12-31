import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const { Pool } = pg

let poolInstance: pg.Pool | null = null
let schemaReadyPromise: Promise<void> | null = null

export function cleanConnectionString(raw?: string): string {
  if (!raw) return ''
  return raw.trim().replace(/^[A-Z0-9_]+=/, '').replace(/^['"]|['"]$/g, '')
}

export function getPool(): pg.Pool {
  if (poolInstance) return poolInstance

  const connectionString = cleanConnectionString(
    process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL,
  )
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured. Add your Neon Postgres connection string to your environment.')
  }

  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString)
  poolInstance = new Pool({
    connectionString,
    max: 6,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  })
  return poolInstance
}

/**
 * Ensures the Neon schema (and seed bank when empty) is initialized once per cold start.
 */
export async function ensureSchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise
  schemaReadyPromise = (async () => {
    const pool = getPool()
    const check = await pool.query<{ exists: string | null }>(
      `SELECT to_regclass('public.chess_games') AS exists`,
    )
    if (!check.rows[0]?.exists) {
      const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql')
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8')
        await pool.query(sql)
      }
    }
    const qCount = await pool.query<{ cnt: number }>(`SELECT count(*)::int AS cnt FROM questions`)
    if ((qCount.rows[0]?.cnt ?? 0) === 0) {
      const seedPath = path.resolve(process.cwd(), 'db', 'seed.sql')
      if (fs.existsSync(seedPath)) {
        const seedSql = fs.readFileSync(seedPath, 'utf8')
        await pool.query(seedSql)
      }
    }
  })().catch(err => {
    schemaReadyPromise = null
    throw err
  })
  return schemaReadyPromise
}

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params?: unknown[],
): Promise<pg.QueryResult<T>> {
  await ensureSchema()
  return getPool().query<T>(text, params)
}

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema()
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}
