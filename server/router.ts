import crypto from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { query } from './db.js'
import {
  clearSessionCookie,
  createGuestUser,
  hashPassword,
  loadSessionBundle,
  requireSession,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from './auth.js'
import * as trivia from './trivia.js'
import * as chess from './chess.js'
import * as social from './social.js'

async function readJsonBody(req: IncomingMessage): Promise<any> {
  // Vercel may pre-parse req.body
  const anyReq = req as any
  if (anyReq.body && typeof anyReq.body === 'object') return anyReq.body
  if (typeof anyReq.body === 'string' && anyReq.body.length > 0) {
    return JSON.parse(anyReq.body)
  }

  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', chunk => {
      raw += chunk
      if (raw.length > 1_000_000) {
        reject(Object.assign(new Error('Request payload too large.'), { status: 413 }))
      }
    })
    req.on('end', () => {
      if (!raw.trim()) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export async function handleApiRequest(req: IncomingMessage, res: ServerResponse) {
  const method = (req.method || 'GET').toUpperCase()
  const parsedUrl = new URL(req.url || '/', 'http://localhost')
  const rewrittenPath = parsedUrl.searchParams.get('__path')
  const rawPathname = rewrittenPath ? `/api/${rewrittenPath.replace(/^\/+/, '')}` : parsedUrl.pathname
  const pathname = rawPathname.replace(/\/+$/, '') || '/'

  if (method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }

  try {
    // Health check
    if (pathname === '/api/health' && method === 'GET') {
      const r = await query<{ ok: number }>('SELECT 1 AS ok')
      return sendJson(res, 200, { ok: r.rows[0]?.ok === 1, database: 'neon-postgres' })
    }

    // ==================== AUTH ====================
    if (pathname === '/api/auth/me' && method === 'GET') {
      const session = await requireSession(req, res)
      await query(`UPDATE profiles SET last_seen_at = now() WHERE user_id = $1`, [session.user.id])
      return sendJson(res, 200, session)
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const session = await requireSession(req, res)
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')
      const displayName = String(body.display_name || '').trim()

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(res, 400, { error: 'Enter a valid email address.' })
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' })
      }
      if (displayName.length < 2 || displayName.length > 24) {
        return sendJson(res, 400, { error: 'Display name must be 2–24 characters.' })
      }

      const taken = await query(`SELECT id FROM users WHERE email = $1 AND id <> $2`, [email, session.user.id])
      if (taken.rows[0]) {
        return sendJson(res, 409, { error: 'An account with this email already exists. Try signing in.' })
      }

      const pwHash = await hashPassword(password)
      let userId = session.user.id

      if (session.user.is_guest) {
        // Upgrade current guest seamlessly — preserves all coins, trivia levels, and chess ELO
        await query(
          `UPDATE users SET email = $1, password_hash = $2, is_guest = false, updated_at = now() WHERE id = $3`,
          [email, pwHash, userId],
        )
        await query(
          `UPDATE profiles SET display_name = $1, updated_at = now() WHERE user_id = $2`,
          [displayName, userId],
        )
      } else {
        const fresh = await createGuestUser()
        userId = fresh.user.id
        await query(
          `UPDATE users SET email = $1, password_hash = $2, is_guest = false, updated_at = now() WHERE id = $3`,
          [email, pwHash, userId],
        )
        await query(
          `UPDATE profiles SET display_name = $1, updated_at = now() WHERE user_id = $2`,
          [displayName, userId],
        )
      }

      const token = await signSessionToken(userId)
      setSessionCookie(res, token)
      const bundle = await loadSessionBundle(userId)
      return sendJson(res, 200, bundle)
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const password = String(body.password || '')

      const uRes = await query<{ id: string; password_hash: string | null }>(
        `SELECT id, password_hash FROM users WHERE email = $1`,
        [email],
      )
      const user = uRes.rows[0]
      if (!user) {
        return sendJson(res, 401, { error: 'Invalid email or password.' })
      }
      if (!user.password_hash) {
        return sendJson(res, 400, {
          error: 'This migrated account needs a new password. Use "Forgot password?" below to set one.',
        })
      }
      const valid = await verifyPassword(password, user.password_hash)
      if (!valid) {
        return sendJson(res, 401, { error: 'Invalid email or password.' })
      }

      const token = await signSessionToken(user.id)
      setSessionCookie(res, token)
      const bundle = await loadSessionBundle(user.id)
      return sendJson(res, 200, bundle)
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      clearSessionCookie(res)
      const guest = await createGuestUser()
      const token = await signSessionToken(guest.user.id)
      setSessionCookie(res, token)
      return sendJson(res, 200, guest)
    }

    if (pathname === '/api/auth/reset-request' && method === 'POST') {
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      if (!email) return sendJson(res, 400, { error: 'Enter your email address.' })

      const uRes = await query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [email])
      if (uRes.rows[0]) {
        const code = String(Math.floor(100000 + Math.random() * 900000))
        const codeHash = crypto.createHash('sha256').update(code).digest('hex')
        await query(
          `UPDATE users
           SET reset_token_hash = $1, reset_token_expires_at = now() + interval '15 minutes'
           WHERE id = $2`,
          [codeHash, uRes.rows[0].id],
        )
        // Return dev hint only when not on Vercel production without email provider
        const devHint = !process.env.VERCEL ? { dev_code: code } : {}
        return sendJson(res, 200, {
          ok: true,
          message: 'If an account exists for that email, a 6-digit recovery code has been issued.',
          ...devHint,
        })
      }
      return sendJson(res, 200, {
        ok: true,
        message: 'If an account exists for that email, a 6-digit recovery code has been issued.',
      })
    }

    if (pathname === '/api/auth/reset-confirm' && method === 'POST') {
      const body = await readJsonBody(req)
      const email = String(body.email || '').trim().toLowerCase()
      const code = String(body.code || '').trim()
      const password = String(body.password || '')

      if (password.length < 6) {
        return sendJson(res, 400, { error: 'New password must be at least 6 characters.' })
      }
      const codeHash = crypto.createHash('sha256').update(code).digest('hex')
      const uRes = await query<{ id: string }>(
        `SELECT id FROM users
         WHERE email = $1 AND reset_token_hash = $2 AND reset_token_expires_at > now()`,
        [email, codeHash],
      )
      if (!uRes.rows[0]) {
        return sendJson(res, 400, { error: 'Invalid or expired recovery code.' })
      }
      const pwHash = await hashPassword(password)
      await query(
        `UPDATE users
         SET password_hash = $1, is_guest = false, reset_token_hash = NULL, reset_token_expires_at = NULL, updated_at = now()
         WHERE id = $2`,
        [pwHash, uRes.rows[0].id],
      )
      const token = await signSessionToken(uRes.rows[0].id)
      setSessionCookie(res, token)
      const bundle = await loadSessionBundle(uRes.rows[0].id)
      return sendJson(res, 200, bundle)
    }

    // ==================== PROFILE & PRESENCE ====================
    const session = await requireSession(req, res)

    if (pathname === '/api/profile' && method === 'PUT') {
      const body = await readJsonBody(req)
      const displayName =
        body.display_name !== undefined ? String(body.display_name).trim() : session.profile.display_name
      if (displayName.length < 2 || displayName.length > 24) {
        return sendJson(res, 400, { error: 'Display name must be 2–24 characters.' })
      }

      let avatarUrl = session.profile.avatar_url
      if (body.avatar_url !== undefined && body.avatar_url !== null) {
        const nextAvatar = String(body.avatar_url)
        if (nextAvatar.length > 420_000) {
          return sendJson(res, 400, { error: 'Avatar image is too large. Please choose a smaller photo.' })
        }
        if (
          nextAvatar.startsWith('bust:') ||
          nextAvatar.startsWith('emoji:') ||
          nextAvatar.startsWith('data:image/') ||
          nextAvatar.startsWith('https://')
        ) {
          avatarUrl = nextAvatar
        }
      }

      let age = session.profile.age
      if (body.age !== undefined) {
        if (body.age === null || body.age === '') {
          age = null
        } else {
          const n = Number(body.age)
          if (!Number.isInteger(n) || n < 13 || n > 100) {
            return sendJson(res, 400, { error: 'Age must be between 13 and 100.' })
          }
          age = n
        }
      }

      const bio = body.bio !== undefined ? String(body.bio).slice(0, 140) : session.profile.bio
      const theme =
        body.theme && ['dark', 'light', 'system'].includes(body.theme)
          ? body.theme
          : session.profile.theme
      const allowedBoards = ['auto', 'obsidian', 'walnut', 'emerald', 'midnight', 'gallery']
      const boardTheme =
        body.board_theme && allowedBoards.includes(String(body.board_theme))
          ? String(body.board_theme)
          : session.profile.board_theme || 'auto'

      await query(
        `UPDATE profiles
         SET display_name = $1, avatar_url = $2, age = $3, bio = $4, theme = $5, board_theme = $6, updated_at = now()
         WHERE user_id = $7`,
        [displayName, avatarUrl, age, bio, theme, boardTheme, session.user.id],
      )
      const updated = await loadSessionBundle(session.user.id)
      return sendJson(res, 200, updated)
    }

    if (pathname === '/api/presence' && method === 'POST') {
      const body = await readJsonBody(req)
      const status = ['online', 'seeking', 'in_game'].includes(body.status) ? body.status : 'online'
      await query(
        `UPDATE profiles SET presence_status = $1, last_seen_at = now() WHERE user_id = $2`,
        [status, session.user.id],
      )
      return sendJson(res, 200, { ok: true })
    }

    if (pathname === '/api/presence/active' && method === 'GET') {
      const resActive = await query(
        `SELECT p.user_id, p.display_name, p.avatar_url, p.presence_status, p.last_seen_at,
                COALESCE(pr.chess_elo, 1200)::int AS chess_elo
         FROM profiles p
         LEFT JOIN player_progress pr ON pr.user_id = p.user_id
         WHERE p.last_seen_at > now() - interval '3 minutes'
         ORDER BY p.last_seen_at DESC
         LIMIT 30`,
      )
      return sendJson(res, 200, {
        count: resActive.rows.length,
        players: resActive.rows.map(p => ({ ...p, is_self: p.user_id === session.user.id })),
      })
    }

    // ==================== TRIVIA ====================
    if (pathname === '/api/trivia/questions' && method === 'GET') {
      const mode = parsedUrl.searchParams.get('mode') === 'community' ? 'community' : 'solo'
      const language = parsedUrl.searchParams.get('language') || 'en'
      const levelParam = parsedUrl.searchParams.get('level')
      const level = levelParam ? Number(levelParam) : null
      const limit = Number(parsedUrl.searchParams.get('limit') || 10)
      const data = await trivia.getNextQuestions(session, mode, language, level, limit)
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/answer' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.submitAnswer(session, body)
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/hint' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.useHint(session, body)
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/solo/finish' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.finishSoloLevel(
        session,
        body.language || 'en',
        Number(body.level || 1),
        Array.isArray(body.question_ids) ? body.question_ids : [],
      )
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/solo/retry' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.unlockSoloRetry(session, body.language || 'en', Number(body.level || 1))
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/community/start' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.startCommunityAttempt(session, body.language || 'en')
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/community/finish' && method === 'POST') {
      const body = await readJsonBody(req)
      const data = await trivia.finishCommunityAttempt(session, String(body.attempt_id || ''))
      return sendJson(res, 200, data)
    }

    if (pathname === '/api/trivia/leaderboard' && method === 'GET') {
      const language = parsedUrl.searchParams.get('language') || 'en'
      const data = await trivia.getCommunityLeaderboard(language, 25)
      return sendJson(res, 200, data)
    }

    // ==================== FRIEND TRIVIA ====================
    if (pathname === '/api/friend/create' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await trivia.createFriendChallenge(session, body.language || 'en'))
    }

    if (pathname === '/api/friend/join' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await trivia.joinFriendChallenge(session, String(body.invite_code || '')))
    }

    if (pathname === '/api/friend/start' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await trivia.startFriendChallenge(session, String(body.challenge_id || '')))
    }

    if (pathname === '/api/friend/cancel' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await trivia.cancelFriendChallenge(session, String(body.challenge_id || '')))
    }

    const friendMatch = pathname.match(/^\/api\/friend\/([0-9a-f-]+)(?:\/(question|answer|finish))?$/i)
    if (friendMatch) {
      const [, challengeId, sub] = friendMatch
      if (!sub && method === 'GET') {
        return sendJson(res, 200, await trivia.getFriendChallengeState(session, challengeId))
      }
      if (sub === 'question' && method === 'GET') {
        const position = Number(parsedUrl.searchParams.get('position') || 1)
        return sendJson(res, 200, await trivia.getFriendQuestion(session, challengeId, position))
      }
      if (sub === 'answer' && method === 'POST') {
        const body = await readJsonBody(req)
        return sendJson(
          res,
          200,
          await trivia.submitFriendAnswer(session, challengeId, Number(body.position || 1), String(body.answer || '')),
        )
      }
      if (sub === 'finish' && method === 'POST') {
        return sendJson(res, 200, await trivia.finishFriendChallenge(session, challengeId))
      }
    }

    // ==================== CHESS ARENA ====================
    if (pathname === '/api/chess/lobby' && method === 'GET') {
      return sendJson(res, 200, await chess.getChessLobby(session))
    }

    if (pathname === '/api/chess/quick-match' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(
        res,
        200,
        await chess.quickMatchChess(session, body.time_control, Boolean(body.any_speed)),
      )
    }

    if (pathname === '/api/chess/challenge' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await chess.createChessChallenge(session, body))
    }

    if (pathname === '/api/chess/join' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await chess.joinChessGame(session, body))
    }

    if (pathname === '/api/chess/cancel' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await chess.cancelChessGame(session, String(body.game_id || '')))
    }

    if (pathname === '/api/chess/ai-result' && method === 'POST') {
      const body = await readJsonBody(req)
      return sendJson(res, 200, await chess.recordAiChessResult(session, body))
    }

    if (pathname === '/api/chess/leaderboard' && method === 'GET') {
      return sendJson(res, 200, await chess.getChessLeaderboard(25))
    }

    const chessMatch = pathname.match(/^\/api\/chess\/([0-9a-f-]+)(?:\/(move|action))?$/i)
    if (chessMatch) {
      const [, gameId, sub] = chessMatch
      if (!sub && method === 'GET') {
        return sendJson(res, 200, await chess.getChessGame(session, gameId))
      }
      if (sub === 'move' && method === 'POST') {
        const body = await readJsonBody(req)
        return sendJson(res, 200, await chess.submitChessMove(session, gameId, body))
      }
      if (sub === 'action' && method === 'POST') {
        const body = await readJsonBody(req)
        return sendJson(res, 200, await chess.performChessAction(session, gameId, body.action))
      }
    }

    // ==================== CORE TEXT CHAT & FULL-DUPLEX WEBRTC VOICE ====================
    const chatMatch = pathname.match(/^\/api\/chat\/([^/]+)$/)
    if (chatMatch) {
      const roomId = chatMatch[1]
      if (method === 'GET') {
        const after = parsedUrl.searchParams.get('after')
        return sendJson(res, 200, await social.getChatRoom(session, roomId, after))
      }
      if (method === 'POST') {
        const body = await readJsonBody(req)
        return sendJson(res, 200, await social.postChatMessage(session, roomId, body))
      }
    }

    const rtcMatch = pathname.match(/^\/api\/rtc\/([^/]+)$/)
    if (rtcMatch) {
      const roomId = rtcMatch[1]
      if (method === 'GET') {
        const afterId = Number(parsedUrl.searchParams.get('after_id') || 0)
        const inVoice = parsedUrl.searchParams.get('in_voice') === '1'
        return sendJson(res, 200, await social.pollRtcSignals(session, roomId, afterId, inVoice))
      }
      if (method === 'POST') {
        const body = await readJsonBody(req)
        return sendJson(res, 200, await social.handleRtcAction(session, roomId, body))
      }
    }

    return sendJson(res, 404, { error: `Unknown endpoint: ${method} ${pathname}` })
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 500
    if (status >= 500) console.error('[API ERROR]', method, pathname, err)
    return sendJson(res, status, { error: err instanceof Error ? err.message : 'Unexpected server error.' })
  }
}
