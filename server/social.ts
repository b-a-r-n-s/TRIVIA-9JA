import { query } from './db.js'
import type { SessionBundle } from './auth.js'

const ROOM_ID_RE = /^[a-zA-Z0-9:_-]{2,80}$/

function sanitizeRoomId(raw: string): string {
  const clean = decodeURIComponent(raw || '').trim()
  if (!ROOM_ID_RE.test(clean)) {
    throw Object.assign(new Error('Invalid room ID.'), { status: 400 })
  }
  return clean
}

export async function getChatRoom(session: SessionBundle, rawRoomId: string, afterIso?: string | null) {
  const roomId = sanitizeRoomId(rawRoomId)

  const [msgRes, peersRes] = await Promise.all([
    afterIso
      ? query(
          `SELECT m.id, m.room_id, m.sender_id, m.body, m.kind, m.created_at,
                  COALESCE(p.display_name, 'Player') AS sender_name,
                  COALESCE(p.avatar_url, 'bust:slate') AS sender_avatar
           FROM chat_messages m
           LEFT JOIN profiles p ON p.user_id = m.sender_id
           WHERE m.room_id = $1 AND m.created_at > $2::timestamptz
           ORDER BY m.created_at ASC
           LIMIT 60`,
          [roomId, afterIso],
        )
      : query(
          `SELECT * FROM (
             SELECT m.id, m.room_id, m.sender_id, m.body, m.kind, m.created_at,
                    COALESCE(p.display_name, 'Player') AS sender_name,
                    COALESCE(p.avatar_url, 'bust:slate') AS sender_avatar
             FROM chat_messages m
             LEFT JOIN profiles p ON p.user_id = m.sender_id
             WHERE m.room_id = $1
             ORDER BY m.created_at DESC
             LIMIT 50
           ) sub
           ORDER BY sub.created_at ASC`,
          [roomId],
        ),
    query(
      `SELECT vp.user_id, vp.muted, vp.joined_at,
              COALESCE(p.display_name, 'Player') AS display_name,
              COALESCE(p.avatar_url, 'bust:slate') AS avatar_url
       FROM voice_participants vp
       LEFT JOIN profiles p ON p.user_id = vp.user_id
       WHERE vp.room_id = $1 AND vp.last_ping_at > now() - interval '18 seconds'
       ORDER BY vp.joined_at ASC`,
      [roomId],
    ),
  ])

  return {
    room_id: roomId,
    messages: msgRes.rows.map(m => ({
      ...m,
      is_self: m.sender_id === session.user.id,
    })),
    voice_peers: peersRes.rows.map(vp => ({
      ...vp,
      is_self: vp.user_id === session.user.id,
    })),
    server_now: new Date().toISOString(),
  }
}

const lastPostAtByUser = new Map<string, number>()

export async function postChatMessage(
  session: SessionBundle,
  rawRoomId: string,
  bodyInput: { body?: string; kind?: string },
) {
  const roomId = sanitizeRoomId(rawRoomId)
  const text = String(bodyInput.body || '').trim()
  if (!text || text.length > 280) {
    throw Object.assign(new Error('Message must be 1–280 characters.'), { status: 400 })
  }
  const nowMs = Date.now()
  const prevMs = lastPostAtByUser.get(session.user.id) ?? 0
  if (nowMs - prevMs < 1000) {
    throw Object.assign(new Error('Slow down — wait a second before sending another message.'), {
      status: 429,
    })
  }
  lastPostAtByUser.set(session.user.id, nowMs)
  if (lastPostAtByUser.size > 5000) {
    for (const [uid, ts] of lastPostAtByUser.entries()) {
      if (nowMs - ts > 10_000) lastPostAtByUser.delete(uid)
    }
  }

  const kind = bodyInput.kind === 'reaction' ? 'reaction' : 'text'

  const inserted = await query(
    `INSERT INTO chat_messages (room_id, sender_id, body, kind)
     VALUES ($1, $2, $3, $4)
     RETURNING id, room_id, sender_id, body, kind, created_at`,
    [roomId, session.user.id, text, kind],
  )

  // Opportunistically cap room history at 200 recent messages so Lounge stays fast at scale
  if (Math.random() < 0.08) {
    void query(
      `DELETE FROM chat_messages
       WHERE room_id = $1
         AND id NOT IN (
           SELECT id FROM chat_messages WHERE room_id = $1 ORDER BY created_at DESC LIMIT 200
         )`,
      [roomId],
    ).catch(() => {})
  }

  const row = inserted.rows[0]
  return {
    message: {
      ...row,
      sender_name: session.profile.display_name,
      sender_avatar: session.profile.avatar_url,
      is_self: true,
    },
  }
}

export async function pollRtcSignals(
  session: SessionBundle,
  rawRoomId: string,
  afterId: number,
  inVoice: boolean,
) {
  const roomId = sanitizeRoomId(rawRoomId)

  // Keep voice membership alive while connected
  if (inVoice) {
    await query(
      `UPDATE voice_participants SET last_ping_at = now() WHERE room_id = $1 AND user_id = $2`,
      [roomId, session.user.id],
    )
  }

  // Opportunistic lightweight cleanup of stale peers & old signals
  await query(`DELETE FROM voice_participants WHERE last_ping_at < now() - interval '25 seconds'`)
  await query(`DELETE FROM rtc_signals WHERE created_at < now() - interval '2 minutes'`)

  const [peersRes, sigRes] = await Promise.all([
    query(
      `SELECT vp.user_id, vp.muted, vp.joined_at,
              COALESCE(p.display_name, 'Player') AS display_name,
              COALESCE(p.avatar_url, 'bust:slate') AS avatar_url
       FROM voice_participants vp
       LEFT JOIN profiles p ON p.user_id = vp.user_id
       WHERE vp.room_id = $1 AND vp.last_ping_at > now() - interval '18 seconds'
       ORDER BY vp.joined_at ASC`,
      [roomId],
    ),
    query(
      `SELECT id::int AS id, room_id, sender_id, target_id, kind, payload, created_at
       FROM rtc_signals
       WHERE room_id = $1
         AND id > $2
         AND sender_id <> $3
         AND (target_id IS NULL OR target_id = $3)
       ORDER BY id ASC
       LIMIT 60`,
      [roomId, Math.max(0, Math.floor(afterId || 0)), session.user.id],
    ),
  ])

  const maxId = sigRes.rows.length > 0 ? sigRes.rows[sigRes.rows.length - 1].id : afterId

  return {
    room_id: roomId,
    voice_peers: peersRes.rows.map(vp => ({
      ...vp,
      is_self: vp.user_id === session.user.id,
    })),
    signals: sigRes.rows,
    last_signal_id: maxId,
  }
}

export async function handleRtcAction(
  session: SessionBundle,
  rawRoomId: string,
  body: {
    action?: 'join' | 'leave' | 'mute' | 'signal'
    muted?: boolean
    target_id?: string | null
    kind?: 'offer' | 'answer' | 'ice'
    payload?: Record<string, unknown>
  },
) {
  const roomId = sanitizeRoomId(rawRoomId)
  const action = body.action

  if (action === 'join') {
    const isLounge = roomId.startsWith('global')
    const isPrivate = roomId.startsWith('private:') || roomId.startsWith('voice:')
    const cap = isLounge ? 6 : isPrivate ? 8 : 6
    const countRes = await query<{ cnt: number }>(
      `SELECT count(*)::int AS cnt FROM voice_participants
       WHERE room_id = $1 AND user_id <> $2 AND last_ping_at > now() - interval '18 seconds'`,
      [roomId, session.user.id],
    )
    if ((countRes.rows[0]?.cnt ?? 0) >= cap) {
      throw Object.assign(
        new Error(
          isLounge
            ? 'Voice stage is full (6/6). Switch to another Lounge channel or open a Private Room.'
            : `Private voice room is full (${cap}/${cap}).`,
        ),
        { status: 409 },
      )
    }

    const preMaxRes = await query<{ max_id: number }>(
      `SELECT COALESCE(MAX(id), 0)::int AS max_id FROM rtc_signals WHERE room_id = $1`,
      [roomId],
    )
    const preJoinMaxId = preMaxRes.rows[0]?.max_id ?? 0
    await query(
      `INSERT INTO voice_participants (room_id, user_id, muted, joined_at, last_ping_at)
       VALUES ($1, $2, $3, now(), now())
       ON CONFLICT (room_id, user_id)
       DO UPDATE SET muted = $3, last_ping_at = now()`,
      [roomId, session.user.id, Boolean(body.muted)],
    )
    await query(
      `INSERT INTO rtc_signals (room_id, sender_id, target_id, kind, payload)
       VALUES ($1, $2, NULL, 'join', '{}'::jsonb)`,
      [roomId, session.user.id],
    )
    const state = await pollRtcSignals(session, roomId, preJoinMaxId, true)
    return { ok: true, ...state }
  }

  if (action === 'leave') {
    await query(`DELETE FROM voice_participants WHERE room_id = $1 AND user_id = $2`, [
      roomId,
      session.user.id,
    ])
    await query(
      `INSERT INTO rtc_signals (room_id, sender_id, target_id, kind, payload)
       VALUES ($1, $2, NULL, 'leave', '{}'::jsonb)`,
      [roomId, session.user.id],
    )
    return { ok: true }
  }

  if (action === 'mute') {
    await query(
      `UPDATE voice_participants SET muted = $1, last_ping_at = now() WHERE room_id = $2 AND user_id = $3`,
      [Boolean(body.muted), roomId, session.user.id],
    )
    return { ok: true }
  }

  if (action === 'signal') {
    if (!body.kind || !['offer', 'answer', 'ice'].includes(body.kind)) {
      throw Object.assign(new Error('Invalid WebRTC signal kind.'), { status: 400 })
    }
    await query(
      `UPDATE voice_participants SET last_ping_at = now() WHERE room_id = $1 AND user_id = $2`,
      [roomId, session.user.id],
    )
    await query(
      `INSERT INTO rtc_signals (room_id, sender_id, target_id, kind, payload)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        roomId,
        session.user.id,
        body.target_id || null,
        body.kind,
        JSON.stringify(body.payload || {}),
      ],
    )
    return { ok: true }
  }

  throw Object.assign(new Error('Unknown RTC action.'), { status: 400 })
}
