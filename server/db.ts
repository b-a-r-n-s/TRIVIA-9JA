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
    } else {
      await pool.query(`
        ALTER TABLE profiles ADD COLUMN IF NOT EXISTS board_theme TEXT NOT NULL DEFAULT 'auto';
        CREATE TABLE IF NOT EXISTS chat_messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          room_id TEXT NOT NULL,
          sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          body TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'reaction', 'system')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages (room_id, created_at DESC);
        CREATE TABLE IF NOT EXISTS voice_participants (
          room_id TEXT NOT NULL,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          muted BOOLEAN NOT NULL DEFAULT false,
          joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          last_ping_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (room_id, user_id)
        );
        CREATE INDEX IF NOT EXISTS idx_voice_participants_room ON voice_participants (room_id, last_ping_at DESC);
        CREATE TABLE IF NOT EXISTS rtc_signals (
          id BIGSERIAL PRIMARY KEY,
          room_id TEXT NOT NULL,
          sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          target_id UUID REFERENCES users(id) ON DELETE CASCADE,
          kind TEXT NOT NULL CHECK (kind IN ('join', 'leave', 'offer', 'answer', 'ice')),
          payload JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
        CREATE INDEX IF NOT EXISTS idx_rtc_signals_room ON rtc_signals (room_id, id ASC);
      `)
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
    // Upgrade any legacy dummy guest names (e.g. NaijaZaria_412) so leaderboards & active lists stay clean
    await pool.query(`
      UPDATE profiles p
      SET display_name = (
        ARRAY[
          'VelvetRook','ObsidianKing','SolarKnight','CrownGambit','NovaBlitz',
          'ApexTactician','MidnightBishop','GoldTempo','SilentCheck','IronCastle',
          'VelvetQueen','CipherRook','JadeKnight','AtlasGambit','VortexKing',
          'OnyxQueen','KairoBlitz','SoraKnight','ZaraGambit','TobiRook',
          'AmaraCrown','LekeVanguard','DamiTempo'
        ]
      )[1 + floor(random() * 23)::int] || (11 + floor(random() * 88)::int)::text,
      updated_at = now()
      FROM users u
      WHERE p.user_id = u.id
        AND u.is_guest = true
        AND (p.display_name ~* '^Naija[A-Za-z]*(_[0-9]+)?$' OR p.display_name ~* '^Naija\\s+Player$')
    `).catch(() => {})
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
