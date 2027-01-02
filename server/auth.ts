import crypto from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import { query, withTransaction } from './db.js'

const COOKIE_NAME = 'trivia9ja_session'
const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    crypto
      .createHash('sha256')
      .update(process.env.DATABASE_URL || 'trivia9ja-dev-secret-change-in-prod')
      .digest('hex')
  return new TextEncoder().encode(secret)
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie || ''
  const out: Record<string, string> = {}
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k) out[k] = decodeURIComponent(v)
  }
  return out
}

export async function signSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getJwtSecret())
}

export async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret())
    return typeof payload.sub === 'string' ? payload.sub : null
  } catch {
    return null
  }
}

export function setSessionCookie(res: ServerResponse, token: string): void {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE}`,
  ]
  if (isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

export function clearSessionCookie(res: ServerResponse): void {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
  const parts = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ]
  if (isProd) parts.push('Secure')
  res.setHeader('Set-Cookie', parts.join('; '))
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export type SessionBundle = {
  user: { id: string; email: string | null; is_guest: boolean }
  profile: {
    user_id: string
    display_name: string
    username: string | null
    avatar_url: string
    age: number | null
    bio: string
    theme: 'dark' | 'light' | 'system'
    board_theme: string
    preferred_language: 'en' | 'ha' | 'yo' | 'ig'
  }
  progress: {
    user_id: string
    coins: number
    current_level: number
    levels_completed: number
    total_correct: number
    total_answered: number
    chess_elo: number
    chess_wins: number
    chess_losses: number
    chess_draws: number
  }
}

const GUEST_HANDLES = [
  'VelvetRook',
  'ObsidianKing',
  'SolarKnight',
  'CrownGambit',
  'NovaBlitz',
  'ApexTactician',
  'MidnightBishop',
  'GoldTempo',
  'SilentCheck',
  'IronCastle',
  'VelvetQueen',
  'CipherRook',
  'JadeKnight',
  'AtlasGambit',
  'VortexKing',
  'OnyxQueen',
  'KairoBlitz',
  'SoraKnight',
  'ZaraGambit',
  'TobiRook',
  'AmaraCrown',
  'LekeVanguard',
  'DamiTempo',
]

export function isLegacyGuestName(name?: string | null): boolean {
  const trimmed = (name || '').trim()
  if (!trimmed) return true
  return /^Naija[A-Za-z]*(_\d+)?$/i.test(trimmed) || /^Naija\s+Player$/i.test(trimmed)
}

export function randomGuestName(): string {
  const handle = GUEST_HANDLES[Math.floor(Math.random() * GUEST_HANDLES.length)]
  const num = Math.floor(11 + Math.random() * 88)
  return `${handle}${num}`
}

export async function loadSessionBundle(userId: string): Promise<SessionBundle | null> {
  const res = await query(
    `SELECT
       u.id, u.email, u.is_guest,
       p.display_name, p.username, p.avatar_url, p.age, p.bio, p.theme, p.board_theme, p.preferred_language,
       pr.coins, pr.current_level, pr.levels_completed, pr.total_correct, pr.total_answered,
       pr.chess_elo, pr.chess_wins, pr.chess_losses, pr.chess_draws
     FROM users u
     LEFT JOIN profiles p ON p.user_id = u.id
     LEFT JOIN player_progress pr ON pr.user_id = u.id
     WHERE u.id = $1`,
    [userId],
  )
  const row = res.rows[0]
  if (!row) return null

  let resolvedName: string = row.display_name || 'Guest'
  if (Boolean(row.is_guest) && isLegacyGuestName(row.display_name)) {
    resolvedName = randomGuestName()
    await query(
      `UPDATE profiles SET display_name = $1, updated_at = now() WHERE user_id = $2`,
      [resolvedName, row.id],
    ).catch(() => {})
  }

  return {
    user: { id: row.id, email: row.email ?? null, is_guest: Boolean(row.is_guest) },
    profile: {
      user_id: row.id,
      display_name: resolvedName,
      username: row.username ?? null,
      avatar_url: row.avatar_url || 'bust:slate',
      age: row.age ?? null,
      bio: row.bio || '',
      theme: row.theme || 'dark',
      board_theme: row.board_theme || 'auto',
      preferred_language: row.preferred_language || 'en',
    },
    progress: {
      user_id: row.id,
      coins: Number(row.coins ?? 150),
      current_level: Number(row.current_level ?? 1),
      levels_completed: Number(row.levels_completed ?? 0),
      total_correct: Number(row.total_correct ?? 0),
      total_answered: Number(row.total_answered ?? 0),
      chess_elo: Number(row.chess_elo ?? 1200),
      chess_wins: Number(row.chess_wins ?? 0),
      chess_losses: Number(row.chess_losses ?? 0),
      chess_draws: Number(row.chess_draws ?? 0),
    },
  }
}

export async function createGuestUser(): Promise<SessionBundle> {
  const displayName = randomGuestName()
  const userId = await withTransaction(async client => {
    const u = await client.query<{ id: string }>(
      `INSERT INTO users (is_guest) VALUES (true) RETURNING id`,
    )
    const id = u.rows[0].id
    await client.query(
      `INSERT INTO profiles (user_id, display_name, avatar_url) VALUES ($1, $2, 'bust:slate')`,
      [id, displayName],
    )
    await client.query(
      `INSERT INTO player_progress (user_id, coins, current_level, chess_elo) VALUES ($1, 150, 1, 1200)`,
      [id],
    )
    return id
  })
  const bundle = await loadSessionBundle(userId)
  if (!bundle) throw new Error('Could not initialize guest player.')
  return bundle
}

/**
 * Resolves the authenticated session from cookie, or transparently creates a guest session.
 */
export async function requireSession(req: IncomingMessage, res: ServerResponse): Promise<SessionBundle> {
  const cookies = parseCookies(req)
  const token = cookies[COOKIE_NAME]
  if (token) {
    const userId = await verifySessionToken(token)
    if (userId) {
      const existing = await loadSessionBundle(userId)
      if (existing) return existing
    }
  }
  const guest = await createGuestUser()
  const newToken = await signSessionToken(guest.user.id)
  setSessionCookie(res, newToken)
  return guest
}
