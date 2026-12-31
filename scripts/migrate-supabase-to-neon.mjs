#!/usr/bin/env node
/**
 * Lift-and-Shift Migration: Supabase PostgreSQL -> Neon PostgreSQL
 *
 * Copies existing Trivia 9ja data (questions, users, profiles, player_progress,
 * community_attempts, friend_challenges) from Supabase into the new Neon schema.
 *
 * Usage:
 *   SUPABASE_DB_URL="postgresql://postgres.<ref>:<pass>@aws-...pooler.supabase.com:5432/postgres" \
 *   DATABASE_URL="postgresql://<user>:<pass>@ep-....neon.tech/neondb?sslmode=require" \
 *   npm run migrate:supabase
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

const sourceUrl = cleanEnvUrl(process.env.SUPABASE_DB_URL)
const targetUrl = cleanEnvUrl(process.env.DATABASE_URL)

if (!sourceUrl || !targetUrl) {
  console.error('Both SUPABASE_DB_URL (Session Pooler URI) and DATABASE_URL (Neon URI) are required.')
  process.exit(1)
}

const source = new pg.Client({ connectionString: sourceUrl, ssl: { rejectUnauthorized: false } })
const target = new pg.Client({
  connectionString: targetUrl,
  ...(/localhost|127\.0\.0\.1/.test(targetUrl) ? {} : { ssl: { rejectUnauthorized: false } }),
})

async function tableExists(client, schema, table) {
  const res = await client.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2`,
    [schema, table],
  )
  return res.rowCount > 0
}

async function getColumns(client, schema, table) {
  const res = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2`,
    [schema, table],
  )
  return new Set(res.rows.map(r => r.column_name))
}

try {
  await source.connect()
  console.log('Connected to Supabase source database.')
  await target.connect()
  console.log('Connected to Neon target database.')

  // 1. Ensure Neon schema exists first
  const schemaSql = fs.readFileSync(path.join(root, 'db', 'schema.sql'), 'utf8')
  await target.query(schemaSql)
  console.log('Ensured Neon schema is up to date.')

  // 2. Migrate auth.users (preserving UUIDs; migrated users can reset password to sign in on Neon)
  if (await tableExists(source, 'auth', 'users')) {
    const authUsers = await source.query(`
      SELECT id, email, raw_user_meta_data, created_at
      FROM auth.users
      ORDER BY created_at ASC
    `)
    let count = 0
    for (const u of authUsers.rows) {
      const isGuest = Boolean(u.raw_user_meta_data?.guest === true || !u.email)
      await target.query(
        `INSERT INTO users (id, email, is_guest, created_at)
         VALUES ($1, $2, $3, COALESCE($4, now()))
         ON CONFLICT (id) DO UPDATE SET
           email = COALESCE(EXCLUDED.email, users.email),
           is_guest = EXCLUDED.is_guest`,
        [u.id, u.email ? String(u.email).toLowerCase() : null, isGuest, u.created_at],
      )
      count++
    }
    console.log(`Migrated ${count} users.`)
  }

  // 3. Migrate public.profiles
  if (await tableExists(source, 'public', 'profiles')) {
    const cols = await getColumns(source, 'public', 'profiles')
    const profiles = await source.query(`SELECT * FROM public.profiles`)
    let count = 0
    for (const p of profiles.rows) {
      const uid = p.user_id || p.id
      if (!uid) continue
      await target.query(`INSERT INTO users (id, is_guest) VALUES ($1, true) ON CONFLICT (id) DO NOTHING`, [uid])
      await target.query(
        `INSERT INTO profiles (user_id, display_name, username, avatar_url, age, bio, theme, preferred_language)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id) DO UPDATE SET
           display_name = EXCLUDED.display_name,
           username = COALESCE(EXCLUDED.username, profiles.username),
           avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url),
           age = COALESCE(EXCLUDED.age, profiles.age),
           bio = COALESCE(EXCLUDED.bio, profiles.bio)`,
        [
          uid,
          p.display_name || 'Naija Player',
          cols.has('username') ? p.username : null,
          cols.has('avatar_url') ? p.avatar_url : 'emoji:eagle',
          cols.has('age') ? p.age : null,
          cols.has('bio') ? (p.bio || '') : '',
          cols.has('theme') && ['dark', 'light', 'system'].includes(p.theme) ? p.theme : 'dark',
          cols.has('preferred_language') && ['en', 'ha', 'yo', 'ig'].includes(p.preferred_language) ? p.preferred_language : 'en',
        ],
      )
      count++
    }
    console.log(`Migrated ${count} profiles.`)
  }

  // 4. Migrate public.player_progress
  if (await tableExists(source, 'public', 'player_progress')) {
    const progress = await source.query(`SELECT * FROM public.player_progress`)
    let count = 0
    for (const row of progress.rows) {
      await target.query(`INSERT INTO users (id, is_guest) VALUES ($1, true) ON CONFLICT (id) DO NOTHING`, [row.user_id])
      await target.query(
        `INSERT INTO player_progress (user_id, coins, current_level, levels_completed, total_correct, total_answered)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
           coins = GREATEST(player_progress.coins, EXCLUDED.coins),
           current_level = GREATEST(player_progress.current_level, EXCLUDED.current_level),
           levels_completed = GREATEST(player_progress.levels_completed, EXCLUDED.levels_completed),
           total_correct = GREATEST(player_progress.total_correct, EXCLUDED.total_correct),
           total_answered = GREATEST(player_progress.total_answered, EXCLUDED.total_answered)`,
        [
          row.user_id,
          Number(row.coins ?? 150),
          Number(row.current_level ?? 1),
          Number(row.levels_completed ?? 0),
          Number(row.total_correct ?? 0),
          Number(row.total_answered ?? 0),
        ],
      )
      count++
    }
    console.log(`Migrated ${count} player_progress records.`)
  }

  // 5. Migrate public.questions (handling string or JSONB array correct_answer)
  if (await tableExists(source, 'public', 'questions')) {
    const qs = await source.query(`SELECT * FROM public.questions`)
    let count = 0
    for (const q of qs.rows) {
      const options = Array.isArray(q.options) ? q.options.map(String) : []
      if (!q.prompt || options.length < 2) continue
      const rawAns = q.correct_answer ?? q.answer ?? options[0]
      const correctAnswer = Array.isArray(rawAns) ? String(rawAns[0] ?? options[0]) : String(rawAns)
      const mode = ['solo', 'community', 'friend'].includes(q.mode) ? q.mode : 'solo'
      const lang = ['en', 'ha', 'yo', 'ig'].includes(q.language) ? q.language : 'en'
      const meta = q.metadata && typeof q.metadata === 'object' ? q.metadata : {}
      const category = String(meta.category || q.category || q.question_type || 'Nigeria')
      await target.query(
        `INSERT INTO questions (id, language, mode, level, question_type, category, prompt, options, correct_answer, clue, explanation, metadata, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12::jsonb, COALESCE($13, true))
         ON CONFLICT DO NOTHING`,
        [
          q.id,
          lang,
          mode,
          q.level ?? null,
          q.question_type || 'multiple_choice',
          category,
          q.prompt,
          JSON.stringify(options),
          correctAnswer,
          q.clue ?? meta.clue ?? null,
          q.explanation ?? meta.explanation ?? null,
          JSON.stringify(meta),
          q.active ?? true,
        ],
      )
      count++
    }
    console.log(`Migrated ${count} trivia questions.`)
  }

  // 6. Migrate public.community_attempts
  if (await tableExists(source, 'public', 'community_attempts')) {
    const attempts = await source.query(`SELECT * FROM public.community_attempts`)
    let count = 0
    for (const a of attempts.rows) {
      await target.query(`INSERT INTO users (id, is_guest) VALUES ($1, true) ON CONFLICT (id) DO NOTHING`, [a.user_id])
      await target.query(
        `INSERT INTO community_attempts (id, user_id, language, started_at, expires_at, finished_at, score, answered_count)
         VALUES ($1, $2, $3, COALESCE($4, now()), COALESCE($5, now()), $6, COALESCE($7, 0), COALESCE($8, 0))
         ON CONFLICT (id) DO NOTHING`,
        [a.id, a.user_id, a.language || 'en', a.started_at, a.expires_at, a.finished_at ?? a.expires_at, a.score, a.answered_count],
      )
      count++
    }
    console.log(`Migrated ${count} community_attempts.`)
  }

  console.log('\nLift-and-shift from Supabase to Neon completed successfully!')
} finally {
  await source.end().catch(() => {})
  await target.end().catch(() => {})
}
