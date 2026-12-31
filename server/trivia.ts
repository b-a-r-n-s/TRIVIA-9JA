import crypto from 'node:crypto'
import { query, withTransaction } from './db.js'
import type { SessionBundle } from './auth.js'

export const SOLO_RETRY_COST = 25
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function generateInviteCode(len = 6): string {
  const bytes = crypto.randomBytes(len)
  let out = ''
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length]
  }
  return out
}

function sanitizeQuestion(row: any) {
  return {
    id: row.id,
    language: row.language,
    mode: row.mode,
    level: row.level,
    question_type: row.question_type,
    category: row.category || row.metadata?.category || 'Nigeria',
    prompt: row.prompt,
    options: Array.isArray(row.options) ? row.options.map(String) : [],
    metadata: row.metadata || {},
  }
}

export async function getNextQuestions(
  session: SessionBundle,
  mode: 'solo' | 'community',
  language: string,
  level: number | null,
  limit = 10,
) {
  const safeLimit = Math.min(Math.max(limit, 1), 20)

  if (mode === 'community') {
    // Draw from community pool + solo pool so community rounds always have plenty of fresh variety
    const res = await query(
      `SELECT * FROM questions
       WHERE active = true AND language = $1
       ORDER BY (CASE WHEN mode = 'community' THEN 0 ELSE 1 END), random()
       LIMIT $2`,
      [language, safeLimit],
    )
    return {
      pool_key: `community:${language}`,
      exhausted: res.rows.length < safeLimit,
      questions: res.rows.map(sanitizeQuestion),
    }
  }

  const targetLevel = Math.min(Math.max(Number(level || 1), 1), 10)
  const isCompletedReplay = targetLevel <= session.progress.levels_completed

  // For already-completed levels, allow unlimited replay without locking the player out
  if (isCompletedReplay) {
    const res = await query(
      `SELECT * FROM questions
       WHERE active = true AND language = $1 AND mode = 'solo' AND level = $2
       ORDER BY random()
       LIMIT $3`,
      [language, targetLevel, safeLimit],
    )
    return {
      pool_key: `solo:${language}:${targetLevel}:replay`,
      exhausted: false,
      replay: true,
      questions: res.rows.map(sanitizeQuestion),
    }
  }

  // Check last retry reset timestamp for this level
  const resetRes = await query<{ reset_at: string }>(
    `SELECT reset_at FROM solo_level_resets
     WHERE user_id = $1 AND language = $2 AND level = $3
     ORDER BY reset_at DESC LIMIT 1`,
    [session.user.id, language, targetLevel],
  )
  const since = resetRes.rows[0]?.reset_at || '1970-01-01T00:00:00Z'

  const unseenRes = await query(
    `SELECT q.* FROM questions q
     WHERE q.active = true AND q.language = $1 AND q.mode = 'solo' AND q.level = $2
       AND NOT EXISTS (
         SELECT 1 FROM user_answers ua
         WHERE ua.user_id = $3 AND ua.question_id = q.id AND ua.mode = 'solo' AND ua.answered_at > $4::timestamptz
       )
     ORDER BY random()
     LIMIT $5`,
    [language, targetLevel, session.user.id, since, safeLimit],
  )

  let rows = unseenRes.rows
  // Zero-friction flow: if fewer than safeLimit unseen remain, seamlessly top up from this level so players can always jump straight back in
  if (rows.length < safeLimit) {
    const existingIds = rows.map(r => r.id)
    const topUpRes = await query(
      `SELECT q.* FROM questions q
       WHERE q.active = true AND q.language = $1 AND q.mode = 'solo' AND q.level = $2
         AND ($3::uuid[] IS NULL OR cardinality($3::uuid[]) = 0 OR NOT (q.id = ANY($3::uuid[])))
       ORDER BY random()
       LIMIT $4`,
      [language, targetLevel, existingIds.length ? existingIds : null, safeLimit - rows.length],
    )
    rows = [...rows, ...topUpRes.rows]
  }

  return {
    pool_key: `solo:${language}:${targetLevel}`,
    exhausted: rows.length === 0,
    replay: rows.length > unseenRes.rows.length,
    questions: rows.map(sanitizeQuestion),
  }
}

export async function submitAnswer(
  session: SessionBundle,
  body: {
    question_id: string
    mode: 'solo' | 'community'
    level: number | null
    attempt_id?: string
    answer: string
    idempotency_key: string
    streak?: number
    response_ms?: number
  },
) {
  if (!body.question_id || !body.answer || !body.idempotency_key) {
    throw Object.assign(new Error('Missing answer parameters.'), { status: 400 })
  }

  return withTransaction(async client => {
    const dup = await client.query(
      `SELECT ua.is_correct, ua.coins_awarded, q.correct_answer, q.explanation, pr.coins
       FROM user_answers ua
       JOIN questions q ON q.id = ua.question_id
       JOIN player_progress pr ON pr.user_id = ua.user_id
       WHERE ua.idempotency_key = $1`,
      [body.idempotency_key],
    )
    if (dup.rows[0]) {
      return {
        correct: Boolean(dup.rows[0].is_correct),
        correct_answer: dup.rows[0].correct_answer,
        explanation: dup.rows[0].explanation ?? null,
        duplicate: true,
        speed_tier: 'normal' as const,
        speed_bonus: 0,
        streak_bonus: 0,
        coins_awarded: Number(dup.rows[0].coins_awarded ?? 0),
        coins_remaining: Number(dup.rows[0].coins ?? 0),
      }
    }

    const qRes = await client.query(
      `SELECT id, correct_answer, explanation, level FROM questions WHERE id = $1`,
      [body.question_id],
    )
    const question = qRes.rows[0]
    if (!question) throw Object.assign(new Error('Question not found.'), { status: 404 })

    const isTimeout = String(body.answer).trim() === '__TIMEOUT__'
    const isCorrect =
      !isTimeout &&
      String(body.answer).trim().toLowerCase() === String(question.correct_answer).trim().toLowerCase()

    const isReplay =
      body.mode === 'solo' &&
      body.level !== null &&
      body.level <= session.progress.levels_completed

    const safeResponseMs = Math.max(250, Math.min(Number(body.response_ms ?? 12000), 15000))
    const safeStreak = Math.max(0, Math.min(Math.floor(Number(body.streak ?? 0)), 10))

    let speedTier: 'lightning' | 'fast' | 'normal' = 'normal'
    let speedBonus = 0
    let streakBonus = 0
    let coinsAwarded = 0

    if (isCorrect) {
      const baseCoins = body.mode === 'community' ? 4 : isReplay ? 2 : 5
      if (safeResponseMs <= 3500) {
        speedTier = 'lightning'
        speedBonus = isReplay ? 2 : 4
      } else if (safeResponseMs <= 6500) {
        speedTier = 'fast'
        speedBonus = isReplay ? 1 : 2
      }
      if (safeStreak >= 2) {
        streakBonus = Math.min(safeStreak - 1, isReplay ? 2 : 5)
      }
      coinsAwarded = baseCoins + speedBonus + streakBonus
    }

    await client.query(
      `INSERT INTO user_answers (user_id, question_id, mode, level, attempt_id, selected_answer, is_correct, coins_awarded, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        session.user.id,
        body.question_id,
        body.mode,
        body.level ?? null,
        body.attempt_id ?? null,
        body.answer,
        isCorrect,
        coinsAwarded,
        body.idempotency_key,
      ],
    )

    const prog = await client.query<{ coins: number }>(
      `UPDATE player_progress
       SET coins = coins + $1,
           total_answered = total_answered + 1,
           total_correct = total_correct + $2,
           updated_at = now()
       WHERE user_id = $3
       RETURNING coins`,
      [coinsAwarded, isCorrect ? 1 : 0, session.user.id],
    )

    if (body.mode === 'community' && body.attempt_id) {
      await client.query(
        `UPDATE community_attempts
         SET answered_count = answered_count + 1,
             score = score + $1
         WHERE id = $2 AND user_id = $3 AND finished_at IS NULL`,
        [isCorrect ? 1 : 0, body.attempt_id, session.user.id],
      )
    }

    return {
      correct: isCorrect,
      correct_answer: question.correct_answer,
      explanation: question.explanation ?? null,
      duplicate: false,
      speed_tier: speedTier,
      speed_bonus: speedBonus,
      streak_bonus: streakBonus,
      coins_awarded: coinsAwarded,
      coins_remaining: Number(prog.rows[0]?.coins ?? session.progress.coins),
    }
  })
}

export async function useHint(
  session: SessionBundle,
  body: {
    question_id: string
    hint_type: 'eliminate' | 'clue'
    already_eliminated?: number[]
    idempotency_key: string
  },
) {
  const cost = body.hint_type === 'eliminate' ? 1 : 2

  return withTransaction(async client => {
    const existing = await client.query(
      `SELECT h.result_payload, h.cost, pr.coins
       FROM hint_usages h
       JOIN player_progress pr ON pr.user_id = h.user_id
       WHERE h.idempotency_key = $1`,
      [body.idempotency_key],
    )
    if (existing.rows[0]) {
      return {
        hint_type: body.hint_type,
        cost: Number(existing.rows[0].cost),
        coins_remaining: Number(existing.rows[0].coins),
        ...existing.rows[0].result_payload,
      }
    }

    const qRes = await client.query(
      `SELECT options, correct_answer, clue FROM questions WHERE id = $1`,
      [body.question_id],
    )
    const question = qRes.rows[0]
    if (!question) throw Object.assign(new Error('Question not found.'), { status: 404 })

    const updated = await client.query<{ coins: number }>(
      `UPDATE player_progress
       SET coins = coins - $1, updated_at = now()
       WHERE user_id = $2 AND coins >= $1
       RETURNING coins`,
      [cost, session.user.id],
    )
    if (!updated.rows[0]) {
      throw Object.assign(new Error('Not enough coins for this hint.'), { status: 400 })
    }

    const payload: Record<string, unknown> = {}
    if (body.hint_type === 'eliminate') {
      const options: string[] = Array.isArray(question.options) ? question.options.map(String) : []
      const already = new Set((body.already_eliminated || []).map(Number))
      const wrongIndices = options
        .map((opt, idx) => ({ opt, idx }))
        .filter(
          ({ opt, idx }) =>
            !already.has(idx) &&
            opt.trim().toLowerCase() !== String(question.correct_answer).trim().toLowerCase(),
        )
        .map(x => x.idx)
      payload.eliminated_option =
        wrongIndices.length > 0
          ? wrongIndices[Math.floor(Math.random() * wrongIndices.length)]
          : null
    } else {
      payload.clue =
        question.clue ||
        'Think carefully about Nigerian history, geography, and cultural heritage.'
    }

    await client.query(
      `INSERT INTO hint_usages (user_id, question_id, hint_type, cost, result_payload, idempotency_key)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [session.user.id, body.question_id, body.hint_type, cost, JSON.stringify(payload), body.idempotency_key],
    )

    return {
      hint_type: body.hint_type,
      cost,
      coins_remaining: Number(updated.rows[0].coins),
      ...payload,
    }
  })
}

export async function finishSoloLevel(
  session: SessionBundle,
  language: string,
  level: number,
  questionIds: string[],
) {
  return withTransaction(async client => {
    const scoreRes = await client.query<{ score: number; answered: number }>(
      `SELECT
         count(*) FILTER (WHERE is_correct)::int AS score,
         count(*)::int AS answered
       FROM (
         SELECT DISTINCT ON (question_id) question_id, is_correct
         FROM user_answers
         WHERE user_id = $1 AND mode = 'solo' AND level = $2
           AND ($3::uuid[] IS NULL OR cardinality($3::uuid[]) = 0 OR question_id = ANY($3::uuid[]))
         ORDER BY question_id, answered_at DESC
       ) latest`,
      [session.user.id, level, questionIds.length ? questionIds : null],
    )
    const score = Number(scoreRes.rows[0]?.score ?? 0)
    const passed = score >= 6
    const firstTimePass = passed && level > session.progress.levels_completed
    const bonusCoins = firstTimePass ? 20 : 0
    const newCompleted = firstTimePass ? level : session.progress.levels_completed
    const newCurrent = firstTimePass ? Math.min(level + 1, 10) : session.progress.current_level

    const prog = await client.query<{ coins: number; current_level: number; levels_completed: number }>(
      `UPDATE player_progress
       SET levels_completed = GREATEST(levels_completed, $1),
           current_level = GREATEST(current_level, $2),
           coins = coins + $3,
           updated_at = now()
       WHERE user_id = $4
       RETURNING coins, current_level, levels_completed`,
      [newCompleted, newCurrent, bonusCoins, session.user.id],
    )

    return {
      completed: passed,
      passed,
      first_time_pass: firstTimePass,
      language,
      level,
      score,
      bonus_coins: bonusCoins,
      coins: Number(prog.rows[0]?.coins ?? session.progress.coins),
      new_current_level: Number(prog.rows[0]?.current_level ?? newCurrent),
      levels_completed: Number(prog.rows[0]?.levels_completed ?? newCompleted),
    }
  })
}

export async function unlockSoloRetry(session: SessionBundle, language: string, level: number) {
  return withTransaction(async client => {
    const updated = await client.query<{ coins: number }>(
      `UPDATE player_progress
       SET coins = coins - $1, updated_at = now()
       WHERE user_id = $2 AND coins >= $1
       RETURNING coins`,
      [SOLO_RETRY_COST, session.user.id],
    )
    if (!updated.rows[0]) {
      throw Object.assign(new Error(`You need at least ${SOLO_RETRY_COST} coins to unlock a retry.`), { status: 400 })
    }

    await client.query(
      `INSERT INTO solo_level_resets (user_id, language, level) VALUES ($1, $2, $3)`,
      [session.user.id, language, level],
    )

    const qRes = await client.query(
      `SELECT * FROM questions
       WHERE active = true AND language = $1 AND mode = 'solo' AND level = $2
       ORDER BY random()
       LIMIT 10`,
      [language, level],
    )

    return {
      coins_remaining: Number(updated.rows[0].coins),
      questions: qRes.rows.map(sanitizeQuestion),
    }
  })
}

export async function startCommunityAttempt(session: SessionBundle, language: string) {
  return withTransaction(async client => {
    const qRes = await client.query(
      `SELECT * FROM questions
       WHERE active = true AND language = $1
       ORDER BY (CASE WHEN mode = 'community' THEN 0 ELSE 1 END), random()
       LIMIT 10`,
      [language],
    )
    if (qRes.rows.length < 10) {
      throw Object.assign(new Error('Not enough questions available for a Community Challenge right now.'), { status: 400 })
    }

    const qIds = qRes.rows.map(r => r.id)
    const attemptRes = await client.query(
      `INSERT INTO community_attempts (user_id, language, expires_at, question_ids)
       VALUES ($1, $2, now() + interval '180 seconds', $3::uuid[])
       RETURNING id, language, started_at, expires_at, score, answered_count`,
      [session.user.id, language, qIds],
    )

    return {
      attempt: attemptRes.rows[0],
      questions: qRes.rows.map(sanitizeQuestion),
      coins: session.progress.coins,
      free_attempt: true,
    }
  })
}

export async function finishCommunityAttempt(session: SessionBundle, attemptId: string) {
  return withTransaction(async client => {
    const res = await client.query(
      `UPDATE community_attempts
       SET finished_at = COALESCE(finished_at, now())
       WHERE id = $1 AND user_id = $2
       RETURNING id, language, score, answered_count`,
      [attemptId, session.user.id],
    )
    const attempt = res.rows[0]
    if (!attempt) throw Object.assign(new Error('Community attempt not found.'), { status: 404 })

    const rankRes = await client.query<{ rank: number; total_players: number }>(
      `WITH best_scores AS (
         SELECT user_id, MAX(score) AS best_score
         FROM community_attempts
         WHERE language = $1 AND finished_at IS NOT NULL
         GROUP BY user_id
       ),
       ranked AS (
         SELECT user_id, best_score, RANK() OVER (ORDER BY best_score DESC) AS rnk
         FROM best_scores
       )
       SELECT
         COALESCE((SELECT rnk FROM ranked WHERE user_id = $2), 1)::int AS rank,
         (SELECT count(*) FROM ranked)::int AS total_players`,
      [attempt.language, session.user.id],
    )

    const prog = await client.query<{ coins: number }>(
      `SELECT coins FROM player_progress WHERE user_id = $1`,
      [session.user.id],
    )

    return {
      attempt_id: attempt.id,
      score: Number(attempt.score),
      answered_count: Number(attempt.answered_count),
      rank: Number(rankRes.rows[0]?.rank ?? 1),
      total_players: Number(rankRes.rows[0]?.total_players ?? 1),
      coins: Number(prog.rows[0]?.coins ?? session.progress.coins),
    }
  })
}

export async function getCommunityLeaderboard(language = 'en', limit = 25) {
  const res = await query(
    `WITH best_scores AS (
       SELECT
         ca.user_id,
         MAX(ca.score)::int AS score,
         SUM(ca.score)::int AS total_score,
         COUNT(*)::int AS games_played,
         MAX(ca.finished_at) AS last_played
       FROM community_attempts ca
       WHERE ca.language = $1 AND ca.finished_at IS NOT NULL
       GROUP BY ca.user_id
     )
     SELECT
       bs.user_id,
       bs.score,
       bs.total_score,
       bs.games_played,
       p.display_name,
       p.username,
       p.avatar_url,
       RANK() OVER (ORDER BY bs.score DESC, bs.total_score DESC, bs.last_played ASC)::int AS rank
     FROM best_scores bs
     LEFT JOIN profiles p ON p.user_id = bs.user_id
     ORDER BY rank ASC
     LIMIT $2`,
    [language, Math.min(limit, 50)],
  )
  return { language, entries: res.rows }
}

// ==================== FRIEND TRIVIA (90-SECOND PRIVATE MATCH) ====================

export async function createFriendChallenge(session: SessionBundle, language = 'en') {
  const qRes = await query<{ id: string }>(
    `SELECT id FROM questions WHERE active = true AND language = $1 ORDER BY random() LIMIT 25`,
    [language],
  )
  if (qRes.rows.length < 5) {
    throw Object.assign(new Error('Not enough questions available for a private match.'), { status: 400 })
  }
  const inviteCode = generateInviteCode(6)
  const res = await query(
    `INSERT INTO friend_challenges (invite_code, creator_id, language, duration_seconds, status, question_ids)
     VALUES ($1, $2, $3, 90, 'waiting', $4::uuid[])
     RETURNING id, invite_code, creator_id, opponent_id, language, duration_seconds, status, started_at, expires_at, creator_score, opponent_score, winner_id`,
    [inviteCode, session.user.id, language, qRes.rows.map(r => r.id)],
  )
  return { challenge: res.rows[0] }
}

export async function joinFriendChallenge(session: SessionBundle, inviteCode: string) {
  const code = inviteCode.trim().toUpperCase()
  return withTransaction(async client => {
    const existing = await client.query(
      `SELECT * FROM friend_challenges WHERE invite_code = $1 FOR UPDATE`,
      [code],
    )
    const ch = existing.rows[0]
    if (!ch) throw Object.assign(new Error('Invite code not found.'), { status: 404 })
    if (ch.status === 'cancelled') throw Object.assign(new Error('This match was cancelled by the host.'), { status: 400 })
    if (ch.creator_id === session.user.id || ch.opponent_id === session.user.id) {
      return { challenge: ch }
    }
    if (ch.status !== 'waiting' || ch.opponent_id) {
      throw Object.assign(new Error('This private match already has two players.'), { status: 400 })
    }
    const updated = await client.query(
      `UPDATE friend_challenges
       SET opponent_id = $1, status = 'ready'
       WHERE id = $2
       RETURNING id, invite_code, creator_id, opponent_id, language, duration_seconds, status, started_at, expires_at, creator_score, opponent_score, winner_id`,
      [session.user.id, ch.id],
    )
    return { challenge: updated.rows[0] }
  })
}

export async function getFriendChallengeState(session: SessionBundle, challengeId: string) {
  const res = await query(
    `SELECT
       fc.id, fc.invite_code, fc.creator_id, fc.opponent_id, fc.language,
       fc.duration_seconds, fc.status, fc.started_at, fc.expires_at,
       fc.creator_score, fc.opponent_score, fc.winner_id,
       cp.display_name AS creator_name, cp.avatar_url AS creator_avatar,
       op.display_name AS opponent_name, op.avatar_url AS opponent_avatar
     FROM friend_challenges fc
     LEFT JOIN profiles cp ON cp.user_id = fc.creator_id
     LEFT JOIN profiles op ON op.user_id = fc.opponent_id
     WHERE fc.id = $1 AND (fc.creator_id = $2 OR fc.opponent_id = $2)`,
    [challengeId, session.user.id],
  )
  const challenge = res.rows[0] || null
  if (!challenge) return { challenge: null, next_position: 1 }

  const posRes = await query<{ pos: number }>(
    `SELECT COALESCE(MAX(position), 0)::int AS pos
     FROM friend_challenge_answers
     WHERE challenge_id = $1 AND user_id = $2`,
    [challengeId, session.user.id],
  )
  return {
    challenge,
    next_position: Number(posRes.rows[0]?.pos ?? 0) + 1,
    server_now: new Date().toISOString(),
  }
}

export async function startFriendChallenge(session: SessionBundle, challengeId: string) {
  const res = await query(
    `UPDATE friend_challenges
     SET status = 'active',
         started_at = now(),
         expires_at = now() + (duration_seconds || ' seconds')::interval
     WHERE id = $1 AND creator_id = $2 AND status = 'ready'
     RETURNING id, invite_code, creator_id, opponent_id, language, duration_seconds, status, started_at, expires_at, creator_score, opponent_score, winner_id`,
    [challengeId, session.user.id],
  )
  if (!res.rows[0]) {
    throw Object.assign(new Error('Only the host can start a ready match.'), { status: 400 })
  }
  return { challenge: res.rows[0] }
}

export async function cancelFriendChallenge(session: SessionBundle, challengeId: string) {
  await query(
    `UPDATE friend_challenges
     SET status = 'cancelled'
     WHERE id = $1 AND (creator_id = $2 OR opponent_id = $2) AND status IN ('waiting', 'ready')`,
    [challengeId, session.user.id],
  )
  return { cancelled: true }
}

export async function getFriendQuestion(session: SessionBundle, challengeId: string, position: number) {
  const chRes = await query(
    `SELECT id, status, expires_at, question_ids
     FROM friend_challenges
     WHERE id = $1 AND (creator_id = $2 OR opponent_id = $2)`,
    [challengeId, session.user.id],
  )
  const ch = chRes.rows[0]
  if (!ch) throw Object.assign(new Error('Challenge not found.'), { status: 404 })
  if (ch.status !== 'active') throw Object.assign(new Error('Match is not active.'), { status: 400 })
  if (ch.expires_at && Date.now() >= Date.parse(ch.expires_at)) {
    throw Object.assign(new Error('Match time expired.'), { status: 400 })
  }
  const qId = ch.question_ids?.[position - 1]
  if (!qId) throw Object.assign(new Error('No more questions available in this round.'), { status: 404 })

  const qRes = await query(`SELECT * FROM questions WHERE id = $1`, [qId])
  if (!qRes.rows[0]) throw Object.assign(new Error('Question unavailable.'), { status: 404 })

  return {
    question: sanitizeQuestion(qRes.rows[0]),
    position,
    expires_at: ch.expires_at,
  }
}

export async function submitFriendAnswer(
  session: SessionBundle,
  challengeId: string,
  position: number,
  answer: string,
) {
  return withTransaction(async client => {
    const chRes = await client.query(
      `SELECT * FROM friend_challenges WHERE id = $1 AND (creator_id = $2 OR opponent_id = $2) FOR UPDATE`,
      [challengeId, session.user.id],
    )
    const ch = chRes.rows[0]
    if (!ch) throw Object.assign(new Error('Challenge not found.'), { status: 404 })
    if (ch.status !== 'active' || (ch.expires_at && Date.now() > Date.parse(ch.expires_at) + 1500)) {
      throw Object.assign(new Error('Match time expired.'), { status: 400 })
    }

    const qId = ch.question_ids?.[position - 1]
    if (!qId) throw Object.assign(new Error('Invalid question position.'), { status: 400 })

    const dup = await client.query(
      `SELECT is_correct FROM friend_challenge_answers WHERE challenge_id = $1 AND user_id = $2 AND position = $3`,
      [challengeId, session.user.id, position],
    )
    const isCreator = ch.creator_id === session.user.id
    if (dup.rows[0]) {
      return {
        correct: Boolean(dup.rows[0].is_correct),
        score: isCreator ? ch.creator_score : ch.opponent_score,
        duplicate: true,
        expires_at: ch.expires_at,
      }
    }

    const qRes = await client.query(`SELECT correct_answer FROM questions WHERE id = $1`, [qId])
    const correctAnswer = qRes.rows[0]?.correct_answer ?? ''
    const isCorrect =
      String(answer).trim().toLowerCase() === String(correctAnswer).trim().toLowerCase()

    await client.query(
      `INSERT INTO friend_challenge_answers (challenge_id, user_id, position, question_id, selected_answer, is_correct)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [challengeId, session.user.id, position, qId, answer, isCorrect],
    )

    let newScore = isCreator ? Number(ch.creator_score) : Number(ch.opponent_score)
    if (isCorrect) {
      newScore += 1
      await client.query(
        isCreator
          ? `UPDATE friend_challenges SET creator_score = creator_score + 1 WHERE id = $1`
          : `UPDATE friend_challenges SET opponent_score = opponent_score + 1 WHERE id = $1`,
        [challengeId],
      )
    }

    return {
      correct: isCorrect,
      correct_answer: correctAnswer,
      score: newScore,
      duplicate: false,
      expires_at: ch.expires_at,
    }
  })
}

export async function finishFriendChallenge(session: SessionBundle, challengeId: string) {
  return withTransaction(async client => {
    const chRes = await client.query(
      `SELECT * FROM friend_challenges WHERE id = $1 AND (creator_id = $2 OR opponent_id = $2) FOR UPDATE`,
      [challengeId, session.user.id],
    )
    const ch = chRes.rows[0]
    if (!ch) throw Object.assign(new Error('Challenge not found.'), { status: 404 })

    if (ch.status === 'active' && ch.expires_at && Date.now() < Date.parse(ch.expires_at) - 1000) {
      throw Object.assign(new Error('Match is still active.'), { status: 409 })
    }

    const creatorScore = Number(ch.creator_score)
    const opponentScore = Number(ch.opponent_score)
    const winnerId =
      creatorScore > opponentScore
        ? ch.creator_id
        : opponentScore > creatorScore
          ? ch.opponent_id
          : null

    let coinsAwarded = 0
    if (!ch.reward_paid) {
      await client.query(
        `UPDATE friend_challenges SET status = 'completed', winner_id = $1, reward_paid = true WHERE id = $2`,
        [winnerId, challengeId],
      )
      if (winnerId) {
        await client.query(`UPDATE player_progress SET coins = coins + 30 WHERE user_id = $1`, [winnerId])
        if (winnerId === session.user.id) coinsAwarded = 30
      } else {
        await client.query(
          `UPDATE player_progress SET coins = coins + 10 WHERE user_id = ANY($1::uuid[])`,
          [[ch.creator_id, ch.opponent_id].filter(Boolean)],
        )
        coinsAwarded = 10
      }
    }

    const prog = await client.query<{ coins: number }>(
      `SELECT coins FROM player_progress WHERE user_id = $1`,
      [session.user.id],
    )

    return {
      challenge_id: ch.id,
      creator_score: creatorScore,
      opponent_score: opponentScore,
      winner_id: winnerId,
      coins_awarded: coinsAwarded,
      coins: Number(prog.rows[0]?.coins ?? session.progress.coins),
      you_won: winnerId === session.user.id,
      tie: winnerId === null,
    }
  })
}
