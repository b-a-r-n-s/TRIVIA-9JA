import pg from 'pg'
import { SCHEMA_SQL, SEED_SQL } from './sqlBundle.js'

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
    throw new Error('DATABASE_URL is not configured. Add your Neon Postgres connection string to Vercel Environment Variables.')
  }

  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString)
  poolInstance = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  })
  return poolInstance
}

/**
 * Ensures the Neon schema and curated Nigerian trivia seed bank exist once per cold start.
 */
export async function ensureSchema(): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise
  schemaReadyPromise = (async () => {
    const pool = getPool()
    const check = await pool.query<{ exists: string | null }>(
      `SELECT to_regclass('public.chess_games') AS exists`,
    )
    if (!check.rows[0]?.exists) {
      await pool.query(SCHEMA_SQL)
    }
    const qCount = await pool.query<{ cnt: number }>(`SELECT count(*)::int AS cnt FROM questions`)
    if ((qCount.rows[0]?.cnt ?? 0) === 0) {
      await pool.query(SEED_SQL)
    } else {
      // Auto-upgrade legacy v1 textbook bank to v2 high-voltage bank without breaking foreign keys
      const v2Check = await pool.query<{ cnt: number }>(
        `SELECT count(*)::int AS cnt FROM questions
         WHERE prompt = 'Which Afrobeats track became the first African song to cross 1 billion streams on Spotify?'
           AND active = true`,
      )
      if ((v2Check.rows[0]?.cnt ?? 0) === 0) {
        await pool.query(`UPDATE questions SET active = false WHERE language = 'en'`)
        await pool.query(SEED_SQL)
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
