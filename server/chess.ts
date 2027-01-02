import crypto from 'node:crypto'
import { Chess } from 'chess.js'
import { query, withTransaction } from './db.js'
import type { SessionBundle } from './auth.js'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const TIME_CONTROLS: Record<string, { initial: number; increment: number }> = {
  '1+0': { initial: 60, increment: 0 },
  '3+0': { initial: 180, increment: 0 },
  '3+2': { initial: 180, increment: 2 },
  '5+0': { initial: 300, increment: 0 },
  '10+0': { initial: 600, increment: 0 },
}

function generateChessCode(): string {
  const bytes = crypto.randomBytes(6)
  let out = ''
  for (let i = 0; i < 6; i++) out += CODE_CHARS[bytes[i] % CODE_CHARS.length]
  return out
}

function parseTimeControl(tc?: string) {
  const key = tc && TIME_CONTROLS[tc] ? tc : '3+2'
  return { timeControl: key, ...TIME_CONTROLS[key] }
}

function computeEloDelta(ratingA: number, ratingB: number, scoreA: number, k = 32): number {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400))
  return Math.round(k * (scoreA - expectedA))
}

function rebuildServerChess(moves: any, fallbackFen?: string): Chess {
  const chess = new Chess()
  if (!Array.isArray(moves) || moves.length === 0) {
    if (fallbackFen) {
      try {
        chess.load(fallbackFen)
      } catch {}
    }
    return chess
  }
  for (const m of moves) {
    let applied = null
    if (m?.san) {
      try {
        applied = chess.move(m.san)
      } catch {
        applied = null
      }
    }
    if (!applied && m?.from && m?.to) {
      try {
        applied = chess.move({
          from: m.from,
          to: m.to,
          ...(m.promotion ? { promotion: m.promotion } : {}),
        })
      } catch {
        applied = null
      }
    }
    if (!applied) {
      const recovered = new Chess()
      if (fallbackFen) {
        try {
          recovered.load(fallbackFen)
        } catch {}
      }
      return recovered
    }
  }
  return chess
}

function hasSufficientMatingMaterial(chess: Chess, color: 'w' | 'b'): boolean {
  const board = chess.board()
  let knights = 0
  let lightBishops = 0
  let darkBishops = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece || piece.color !== color) continue
      if (piece.type === 'p' || piece.type === 'r' || piece.type === 'q') return true
      if (piece.type === 'n') knights += 1
      if (piece.type === 'b') {
        if ((r + c) % 2 === 0) lightBishops += 1
        else darkBishops += 1
      }
    }
  }
  if (lightBishops + darkBishops >= 1 && knights >= 1) return true
  if (lightBishops >= 1 && darkBishops >= 1) return true
  if (knights >= 2) return true
  return false
}

function resolveTimeoutResult(chess: Chess, flagged: 'w' | 'b'): { winner: 'w' | 'b' | 'draw'; reason: string } {
  const opponent: 'w' | 'b' = flagged === 'w' ? 'b' : 'w'
  if (!hasSufficientMatingMaterial(chess, opponent)) {
    return { winner: 'draw', reason: 'timeout vs insufficient material' }
  }
  return { winner: opponent, reason: 'timeout' }
}

function computeLiveClocks(game: any) {
  let whiteMs = Number(game.white_time_ms)
  let blackMs = Number(game.black_time_ms)
  let flagged: 'w' | 'b' | null = null

  if (game.status === 'active' && game.last_move_at) {
    const chess = new Chess(game.fen)
    const turn = chess.turn()
    const elapsed = Math.max(0, Date.now() - Date.parse(game.last_move_at))
    if (turn === 'w') {
      whiteMs = Math.max(0, whiteMs - elapsed)
      if (whiteMs === 0) flagged = 'w'
    } else {
      blackMs = Math.max(0, blackMs - elapsed)
      if (blackMs === 0) flagged = 'b'
    }
  }
  return { whiteMs, blackMs, flagged }
}

async function finalizeChessOutcome(
  client: any,
  game: any,
  winner: 'w' | 'b' | 'draw',
  reason: string,
  whiteMs: number,
  blackMs: number,
) {
  if (game.status === 'completed') return game

  let deltaWhite = 0
  let deltaBlack = 0

  if (game.white_id && game.black_id && game.white_id !== game.black_id) {
    const eloRes = await client.query(
      `SELECT user_id, chess_elo FROM player_progress WHERE user_id IN ($1, $2)`,
      [game.white_id, game.black_id],
    )
    const map = new Map<string, number>()
    for (const r of eloRes.rows) map.set(r.user_id, Number(r.chess_elo ?? 1200))
    const wElo = map.get(game.white_id) ?? 1200
    const bElo = map.get(game.black_id) ?? 1200

    const scoreW = winner === 'w' ? 1 : winner === 'draw' ? 0.5 : 0
    deltaWhite = computeEloDelta(wElo, bElo, scoreW)
    deltaBlack = -deltaWhite

    const wCoins = winner === 'w' ? 25 : winner === 'draw' ? 10 : 5
    const bCoins = winner === 'b' ? 25 : winner === 'draw' ? 10 : 5

    await client.query(
      `UPDATE player_progress
       SET chess_elo = GREATEST(400, chess_elo + $1),
           chess_wins = chess_wins + $2,
           chess_losses = chess_losses + $3,
           chess_draws = chess_draws + $4,
           coins = coins + $5,
           updated_at = now()
       WHERE user_id = $6`,
      [deltaWhite, winner === 'w' ? 1 : 0, winner === 'b' ? 1 : 0, winner === 'draw' ? 1 : 0, wCoins, game.white_id],
    )
    await client.query(
      `UPDATE player_progress
       SET chess_elo = GREATEST(400, chess_elo + $1),
           chess_wins = chess_wins + $2,
           chess_losses = chess_losses + $3,
           chess_draws = chess_draws + $4,
           coins = coins + $5,
           updated_at = now()
       WHERE user_id = $6`,
      [deltaBlack, winner === 'b' ? 1 : 0, winner === 'w' ? 1 : 0, winner === 'draw' ? 1 : 0, bCoins, game.black_id],
    )
  }

  const updated = await client.query(
    `UPDATE chess_games
     SET status = 'completed',
         winner = $1,
         result_reason = $2,
         white_time_ms = $3,
         black_time_ms = $4,
         elo_delta_white = $5,
         elo_delta_black = $6,
         draw_offer_by = NULL,
         updated_at = now()
     WHERE id = $7
     RETURNING *`,
    [winner, reason, whiteMs, blackMs, deltaWhite, deltaBlack, game.id],
  )
  return updated.rows[0]
}

async function hydrateGame(gameId: string) {
  const res = await query(
    `SELECT
       g.*,
       wp.display_name AS white_name, wp.avatar_url AS white_avatar, wpr.chess_elo AS white_elo,
       bp.display_name AS black_name, bp.avatar_url AS black_avatar, bpr.chess_elo AS black_elo
     FROM chess_games g
     LEFT JOIN profiles wp ON wp.user_id = g.white_id
     LEFT JOIN player_progress wpr ON wpr.user_id = g.white_id
     LEFT JOIN profiles bp ON bp.user_id = g.black_id
     LEFT JOIN player_progress bpr ON bpr.user_id = g.black_id
     WHERE g.id = $1`,
    [gameId],
  )
  const g = res.rows[0]
  if (!g) return null
  const { whiteMs, blackMs } = computeLiveClocks(g)
  return {
    ...g,
    live_white_time_ms: whiteMs,
    live_black_time_ms: blackMs,
    server_now: new Date().toISOString(),
  }
}

export async function getChessLobby(session: SessionBundle) {
  // Touch caller presence automatically when viewing lobby
  await query(
    `UPDATE profiles SET last_seen_at = now(), updated_at = now() WHERE user_id = $1`,
    [session.user.id],
  )

  // Clean up stale waiting games older than 20 minutes
  await query(
    `UPDATE chess_games SET status = 'abandoned'
     WHERE status = 'waiting' AND created_at < now() - interval '20 minutes'`,
  )

  const [openGamesRes, activePlayersRes, myGamesRes, lbRes] = await Promise.all([
    query(
      `SELECT
         g.id, g.invite_code, g.time_control, g.initial_seconds, g.increment_seconds,
         g.white_id, g.black_id, g.invited_user_id, g.created_at,
         COALESCE(wp.display_name, bp.display_name, 'Player') AS host_name,
         COALESCE(wp.avatar_url, bp.avatar_url, 'emoji:eagle') AS host_avatar,
         COALESCE(wpr.chess_elo, bpr.chess_elo, 1200)::int AS host_elo,
         CASE WHEN g.white_id IS NOT NULL THEN 'w' ELSE 'b' END AS host_color
       FROM chess_games g
       LEFT JOIN profiles wp ON wp.user_id = g.white_id
       LEFT JOIN player_progress wpr ON wpr.user_id = g.white_id
       LEFT JOIN profiles bp ON bp.user_id = g.black_id
       LEFT JOIN player_progress bpr ON bpr.user_id = g.black_id
       WHERE g.status = 'waiting'
         AND (
           (g.mode = 'online' AND g.invited_user_id IS NULL)
           OR g.invited_user_id = $1
         )
       ORDER BY (CASE WHEN g.invited_user_id = $1 THEN 0 ELSE 1 END), g.created_at DESC
       LIMIT 20`,
      [session.user.id],
    ),
    query(
      `SELECT
         p.user_id, p.display_name, p.avatar_url, p.presence_status, p.last_seen_at,
         COALESCE(pr.chess_elo, 1200)::int AS chess_elo,
         COALESCE(pr.chess_wins, 0)::int AS chess_wins,
         COALESCE(pr.chess_losses, 0)::int AS chess_losses
       FROM profiles p
       LEFT JOIN player_progress pr ON pr.user_id = p.user_id
       WHERE p.last_seen_at > now() - interval '3 minutes'
       ORDER BY (CASE WHEN p.user_id = $1 THEN 1 ELSE 0 END), p.last_seen_at DESC
       LIMIT 30`,
      [session.user.id],
    ),
    query(
      `SELECT id, status, invite_code, time_control
       FROM chess_games
       WHERE status IN ('waiting', 'active')
         AND (white_id = $1 OR black_id = $1)
       ORDER BY (CASE WHEN status = 'active' THEN 0 ELSE 1 END), updated_at DESC
       LIMIT 1`,
      [session.user.id],
    ),
    getChessLeaderboard(10),
  ])

  const activeGame = myGamesRes.rows[0] ? await hydrateGame(myGamesRes.rows[0].id) : null

  return {
    open_games: openGamesRes.rows,
    active_players: activePlayersRes.rows.map(p => ({
      ...p,
      is_self: p.user_id === session.user.id,
    })),
    my_active_game: activeGame,
    leaderboard: lbRes.entries,
  }
}

export async function quickMatchChess(
  session: SessionBundle,
  timeControlInput?: string,
  anySpeed = false,
) {
  const { timeControl, initial, increment } = parseTimeControl(timeControlInput)
  const myElo = Number(session.progress?.chess_elo ?? 1200)

  const gameId = await withTransaction(async client => {
    // 1. Check if caller already has an active game
    const existingActive = await client.query<{ id: string }>(
      `SELECT id FROM chess_games
       WHERE status = 'active' AND (white_id = $1 OR black_id = $1)
       ORDER BY updated_at DESC LIMIT 1`,
      [session.user.id],
    )
    if (existingActive.rows[0]) return existingActive.rows[0].id

    // 2. Abandon any previous waiting seek by caller
    await client.query(
      `UPDATE chess_games SET status = 'abandoned'
       WHERE status = 'waiting' AND (white_id = $1 OR black_id = $1)`,
      [session.user.id],
    )

    // 3. Look for closest-ELO waiting player seeking the same time control
    let match = await client.query(
      `SELECT g.* FROM chess_games g
       LEFT JOIN player_progress pr ON pr.user_id = COALESCE(g.white_id, g.black_id)
       WHERE g.status = 'waiting' AND g.mode = 'online' AND g.invited_user_id IS NULL
         AND g.time_control = $1
         AND COALESCE(g.white_id, g.black_id) <> $2
       ORDER BY ABS(COALESCE(pr.chess_elo, 1200) - $3) ASC, g.created_at ASC
       LIMIT 1
       FOR UPDATE OF g SKIP LOCKED`,
      [timeControl, session.user.id, myElo],
    )

    // 3b. Optional "Match Any Speed" fallback matches any open random seek regardless of time control
    if (!match.rows[0] && anySpeed) {
      match = await client.query(
        `SELECT g.* FROM chess_games g
         LEFT JOIN player_progress pr ON pr.user_id = COALESCE(g.white_id, g.black_id)
         WHERE g.status = 'waiting' AND g.mode = 'online' AND g.invited_user_id IS NULL
           AND COALESCE(g.white_id, g.black_id) <> $1
         ORDER BY ABS(COALESCE(pr.chess_elo, 1200) - $2) ASC, g.created_at ASC
         LIMIT 1
         FOR UPDATE OF g SKIP LOCKED`,
        [session.user.id, myElo],
      )
    }

    if (match.rows[0]) {
      const g = match.rows[0]
      const joinAsWhite = !g.white_id
      await client.query(
        joinAsWhite
          ? `UPDATE chess_games SET white_id = $1, status = 'active', last_move_at = now(), updated_at = now() WHERE id = $2`
          : `UPDATE chess_games SET black_id = $1, status = 'active', last_move_at = now(), updated_at = now() WHERE id = $2`,
        [session.user.id, g.id],
      )
      await client.query(
        `UPDATE profiles SET presence_status = 'in_game', last_seen_at = now() WHERE user_id IN ($1, $2)`,
        [session.user.id, g.white_id || g.black_id],
      )
      return g.id
    }

    // 4. Otherwise open a new live seek in the lobby
    const playWhite = Math.random() < 0.5
    const initialMs = initial * 1000
    const created = await client.query<{ id: string }>(
      `INSERT INTO chess_games (invite_code, mode, time_control, initial_seconds, increment_seconds, white_id, black_id, status, white_time_ms, black_time_ms)
       VALUES ($1, 'online', $2, $3, $4, $5, $6, 'waiting', $7, $7)
       RETURNING id`,
      [
        generateChessCode(),
        timeControl,
        initial,
        increment,
        playWhite ? session.user.id : null,
        playWhite ? null : session.user.id,
        initialMs,
      ],
    )
    await client.query(
      `UPDATE profiles SET presence_status = 'seeking', last_seen_at = now() WHERE user_id = $1`,
      [session.user.id],
    )
    return created.rows[0].id
  })

  return { game: await hydrateGame(gameId) }
}

export async function createChessChallenge(
  session: SessionBundle,
  body: {
    mode?: 'online' | 'private'
    time_control?: string
    preferred_color?: 'w' | 'b' | 'random'
    target_user_id?: string | null
  },
) {
  const { timeControl, initial, increment } = parseTimeControl(body.time_control)
  const color =
    body.preferred_color === 'w'
      ? 'w'
      : body.preferred_color === 'b'
        ? 'b'
        : Math.random() < 0.5
          ? 'w'
          : 'b'
  const mode = body.mode === 'private' ? 'private' : 'online'
  const initialMs = initial * 1000

  const created = await query<{ id: string }>(
    `INSERT INTO chess_games (
       invite_code, mode, time_control, initial_seconds, increment_seconds,
       white_id, black_id, invited_user_id, status, white_time_ms, black_time_ms
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'waiting', $9, $9)
     RETURNING id`,
    [
      generateChessCode(),
      mode,
      timeControl,
      initial,
      increment,
      color === 'w' ? session.user.id : null,
      color === 'b' ? session.user.id : null,
      body.target_user_id || null,
      initialMs,
    ],
  )
  await query(
    `UPDATE profiles SET presence_status = 'seeking', last_seen_at = now() WHERE user_id = $1`,
    [session.user.id],
  )
  return { game: await hydrateGame(created.rows[0].id) }
}

export async function joinChessGame(
  session: SessionBundle,
  body: { game_id?: string; invite_code?: string },
) {
  const gameId = await withTransaction(async client => {
    const res = body.game_id
      ? await client.query(`SELECT * FROM chess_games WHERE id = $1 FOR UPDATE`, [body.game_id])
      : await client.query(`SELECT * FROM chess_games WHERE invite_code = $1 FOR UPDATE`, [
          String(body.invite_code || '').trim().toUpperCase(),
        ])
    const g = res.rows[0]
    if (!g) throw Object.assign(new Error('Chess match not found.'), { status: 404 })
    if (g.white_id === session.user.id || g.black_id === session.user.id) {
      return g.id
    }
    if (g.status !== 'waiting') {
      throw Object.assign(new Error('This chess match is no longer open.'), { status: 400 })
    }
    const joinAsWhite = !g.white_id
    await client.query(
      joinAsWhite
        ? `UPDATE chess_games SET white_id = $1, status = 'active', last_move_at = now(), updated_at = now() WHERE id = $2`
        : `UPDATE chess_games SET black_id = $1, status = 'active', last_move_at = now(), updated_at = now() WHERE id = $2`,
      [session.user.id, g.id],
    )
    await client.query(
      `UPDATE profiles SET presence_status = 'in_game', last_seen_at = now() WHERE user_id IN ($1, $2)`,
      [session.user.id, g.white_id || g.black_id],
    )
    return g.id
  })
  return { game: await hydrateGame(gameId) }
}

export async function cancelChessGame(session: SessionBundle, gameId: string) {
  await query(
    `UPDATE chess_games SET status = 'abandoned', updated_at = now()
     WHERE id = $1 AND status = 'waiting' AND (white_id = $2 OR black_id = $2)`,
    [gameId, session.user.id],
  )
  await query(
    `UPDATE profiles SET presence_status = 'online', last_seen_at = now() WHERE user_id = $1`,
    [session.user.id],
  )
  return { cancelled: true }
}

export async function getChessGame(session: SessionBundle, gameId: string) {
  // Check for clock timeout automatically on poll (with FIDE Art. 6.9 insufficient material check)
  await withTransaction(async client => {
    const res = await client.query(`SELECT * FROM chess_games WHERE id = $1 FOR UPDATE`, [gameId])
    const g = res.rows[0]
    if (!g) return
    if (g.status === 'active') {
      const { whiteMs, blackMs, flagged } = computeLiveClocks(g)
      if (flagged) {
        const chess = rebuildServerChess(g.moves, g.fen)
        const outcome = resolveTimeoutResult(chess, flagged)
        await finalizeChessOutcome(client, g, outcome.winner, outcome.reason, whiteMs, blackMs)
      }
    }
  })

  // Keep player presence warm while in game
  await query(`UPDATE profiles SET last_seen_at = now() WHERE user_id = $1`, [session.user.id])

  const game = await hydrateGame(gameId)
  if (!game) throw Object.assign(new Error('Chess game not found.'), { status: 404 })
  return { game }
}

export async function submitChessMove(
  session: SessionBundle,
  gameId: string,
  body: { from: string; to: string; promotion?: string },
) {
  await withTransaction(async client => {
    const res = await client.query(`SELECT * FROM chess_games WHERE id = $1 FOR UPDATE`, [gameId])
    const g = res.rows[0]
    if (!g) throw Object.assign(new Error('Game not found.'), { status: 404 })
    if (g.status !== 'active') throw Object.assign(new Error('Game is not active.'), { status: 400 })

    // Replay full move history so threefold repetition, 50-move rule, and full PGN are 100% accurate
    const chess = rebuildServerChess(g.moves, g.fen)
    const turn = chess.turn()
    const isWhite = g.white_id === session.user.id
    const isBlack = g.black_id === session.user.id

    if ((turn === 'w' && !isWhite) || (turn === 'b' && !isBlack)) {
      throw Object.assign(new Error('It is not your turn.'), { status: 403 })
    }

    let { whiteMs, blackMs, flagged } = computeLiveClocks(g)
    if (flagged) {
      const outcome = resolveTimeoutResult(chess, flagged)
      await finalizeChessOutcome(client, g, outcome.winner, outcome.reason, whiteMs, blackMs)
      return
    }

    // Strictly validate promotion piece only on genuine pawn promotion moves
    const legalFrom = chess.moves({ square: body.from as any, verbose: true })
    const matchingMoves = legalFrom.filter(m => m.to === body.to)
    if (matchingMoves.length === 0) {
      throw Object.assign(new Error('Illegal chess move.'), { status: 400 })
    }
    const requiresPromo = matchingMoves.some(m => Boolean(m.promotion))
    const validPromo = ['q', 'r', 'b', 'n'].includes(String(body.promotion || ''))
      ? String(body.promotion)
      : 'q'

    let moveResult
    try {
      moveResult = chess.move(
        requiresPromo
          ? { from: body.from, to: body.to, promotion: validPromo }
          : { from: body.from, to: body.to },
      )
    } catch {
      throw Object.assign(new Error('Illegal chess move.'), { status: 400 })
    }
    if (!moveResult) throw Object.assign(new Error('Illegal chess move.'), { status: 400 })

    // Add Fischer increment after legal move
    const incMs = Number(g.increment_seconds ?? 0) * 1000
    if (turn === 'w') whiteMs += incMs
    else blackMs += incMs

    const existingMoves = Array.isArray(g.moves) ? g.moves : []
    const nextMoves = [
      ...existingMoves,
      {
        san: moveResult.san,
        from: moveResult.from,
        to: moveResult.to,
        color: moveResult.color,
        piece: moveResult.piece,
        captured: moveResult.captured || null,
        promotion: moveResult.promotion || null,
      },
    ]

    await client.query(
      `UPDATE chess_games
       SET fen = $1,
           pgn = $2,
           moves = $3::jsonb,
           white_time_ms = $4,
           black_time_ms = $5,
           last_move_at = now(),
           draw_offer_by = NULL,
           updated_at = now()
       WHERE id = $6`,
      [chess.fen(), chess.pgn(), JSON.stringify(nextMoves), whiteMs, blackMs, gameId],
    )

    // Enforce every FIDE terminal game-over condition
    if (chess.isCheckmate()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, turn, 'checkmate', whiteMs, blackMs)
    } else if (chess.isStalemate()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, 'draw', 'stalemate', whiteMs, blackMs)
    } else if (chess.isInsufficientMaterial()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, 'draw', 'insufficient material', whiteMs, blackMs)
    } else if (chess.isThreefoldRepetition()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, 'draw', 'threefold repetition', whiteMs, blackMs)
    } else if (typeof chess.isDrawByFiftyMoves === 'function' && chess.isDrawByFiftyMoves()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, 'draw', 'fifty-move rule', whiteMs, blackMs)
    } else if (chess.isDraw()) {
      await finalizeChessOutcome(client, { ...g, status: 'active' }, 'draw', 'draw', whiteMs, blackMs)
    }
  })

  return { game: await hydrateGame(gameId) }
}

export async function performChessAction(
  session: SessionBundle,
  gameId: string,
  action: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw',
) {
  await withTransaction(async client => {
    const res = await client.query(`SELECT * FROM chess_games WHERE id = $1 FOR UPDATE`, [gameId])
    const g = res.rows[0]
    if (!g) throw Object.assign(new Error('Game not found.'), { status: 404 })
    if (g.white_id !== session.user.id && g.black_id !== session.user.id) {
      throw Object.assign(new Error('Not a participant in this game.'), { status: 403 })
    }
    if (g.status !== 'active') return

    const { whiteMs, blackMs } = computeLiveClocks(g)
    if (action === 'resign') {
      const winner = g.white_id === session.user.id ? 'b' : 'w'
      await finalizeChessOutcome(client, g, winner, 'resignation', whiteMs, blackMs)
    } else if (action === 'offer_draw') {
      await client.query(`UPDATE chess_games SET draw_offer_by = $1, updated_at = now() WHERE id = $2`, [
        session.user.id,
        gameId,
      ])
    } else if (action === 'decline_draw') {
      await client.query(`UPDATE chess_games SET draw_offer_by = NULL, updated_at = now() WHERE id = $1`, [gameId])
    } else if (action === 'accept_draw') {
      if (g.draw_offer_by && g.draw_offer_by !== session.user.id) {
        await finalizeChessOutcome(client, g, 'draw', 'agreement', whiteMs, blackMs)
      }
    }
  })
  return { game: await hydrateGame(gameId) }
}

export async function recordAiChessResult(
  session: SessionBundle,
  body: { difficulty: 'rookie' | 'club' | 'tactician' | 'master'; outcome: 'win' | 'draw' | 'loss' },
) {
  const rewardTable: Record<string, number> = { rookie: 10, club: 15, tactician: 25, master: 40 }
  const coinsAwarded =
    body.outcome === 'win'
      ? (rewardTable[body.difficulty] ?? 15)
      : body.outcome === 'draw'
        ? 5
        : 0

  const prog = await query<{ coins: number }>(
    `UPDATE player_progress
     SET coins = coins + $1, updated_at = now()
     WHERE user_id = $2
     RETURNING coins`,
    [coinsAwarded, session.user.id],
  )
  return {
    coins_awarded: coinsAwarded,
    coins: Number(prog.rows[0]?.coins ?? session.progress.coins),
  }
}

export async function getChessLeaderboard(limit = 25) {
  const res = await query(
    `SELECT
       pr.user_id,
       p.display_name,
       p.username,
       p.avatar_url,
       pr.chess_elo::int AS chess_elo,
       pr.chess_wins::int AS chess_wins,
       pr.chess_losses::int AS chess_losses,
       pr.chess_draws::int AS chess_draws,
       (pr.chess_wins + pr.chess_losses + pr.chess_draws)::int AS games_played,
       RANK() OVER (ORDER BY pr.chess_elo DESC, pr.chess_wins DESC)::int AS rank
     FROM player_progress pr
     JOIN profiles p ON p.user_id = pr.user_id
     WHERE (pr.chess_wins + pr.chess_losses + pr.chess_draws) > 0 OR pr.chess_elo <> 1200
     ORDER BY rank ASC
     LIMIT $1`,
    [Math.min(limit, 50)],
  )
  return { entries: res.rows }
}
