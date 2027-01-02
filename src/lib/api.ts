// Typed client API layer for TRIVIA 9JA + Chess Arena (Neon + Vercel /api)

export type LanguageCode = 'en' | 'ha' | 'yo' | 'ig'
export type TriviaMode = 'solo' | 'community'

export type PlayerUser = {
  id: string
  email: string | null
  is_guest: boolean
}

export type BoardThemeId = 'auto' | 'obsidian' | 'walnut' | 'emerald' | 'midnight' | 'gallery'

export type PlayerProfile = {
  user_id: string
  display_name: string
  username: string | null
  avatar_url: string
  age: number | null
  bio: string
  theme: 'dark' | 'light' | 'system'
  board_theme?: BoardThemeId
  preferred_language: LanguageCode
}

export type ChatMessage = {
  id: string
  room_id: string
  sender_id: string
  sender_name: string
  sender_avatar: string
  body: string
  kind: 'text' | 'reaction' | 'system'
  created_at: string
  is_self: boolean
}

export type VoicePeer = {
  user_id: string
  display_name: string
  avatar_url: string
  muted: boolean
  joined_at: string
  is_self: boolean
}

export type RtcSignalRecord = {
  id: number
  room_id: string
  sender_id: string
  target_id: string | null
  kind: 'join' | 'leave' | 'offer' | 'answer' | 'ice'
  payload: Record<string, any>
  created_at: string
}

export type PlayerProgress = {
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

export type SessionBundle = {
  user: PlayerUser
  profile: PlayerProfile
  progress: PlayerProgress
}

export type GameQuestion = {
  id: string
  language: LanguageCode
  mode: string
  level: number | null
  question_type: string
  category: string
  prompt: string
  options: string[]
  metadata: Record<string, unknown>
}

export type ActivePlayer = {
  user_id: string
  display_name: string
  avatar_url: string
  presence_status: 'online' | 'seeking' | 'in_game' | 'offline'
  last_seen_at: string
  chess_elo: number
  chess_wins?: number
  chess_losses?: number
  is_self: boolean
}

export type CommunityLeaderboardEntry = {
  user_id: string
  display_name: string | null
  username: string | null
  avatar_url: string | null
  score: number
  total_score: number
  games_played: number
  rank: number
}

export type ChessLeaderboardEntry = {
  user_id: string
  display_name: string
  username: string | null
  avatar_url: string | null
  chess_elo: number
  chess_wins: number
  chess_losses: number
  chess_draws: number
  games_played: number
  rank: number
}

export type FriendChallenge = {
  id: string
  invite_code: string
  creator_id: string
  opponent_id: string | null
  language: LanguageCode
  duration_seconds: number
  status: 'waiting' | 'ready' | 'active' | 'completed' | 'cancelled'
  started_at: string | null
  expires_at: string | null
  creator_score: number
  opponent_score: number
  winner_id: string | null
  creator_name?: string
  creator_avatar?: string
  opponent_name?: string
  opponent_avatar?: string
}

export type ChessMoveRecord = {
  san: string
  from: string
  to: string
  color: 'w' | 'b'
  piece: string
  captured: string | null
}

export type ChessGameRecord = {
  id: string
  invite_code: string | null
  mode: 'online' | 'private'
  time_control: string
  initial_seconds: number
  increment_seconds: number
  white_id: string | null
  black_id: string | null
  invited_user_id: string | null
  status: 'waiting' | 'active' | 'completed' | 'abandoned'
  fen: string
  pgn: string
  moves: ChessMoveRecord[]
  white_time_ms: number
  black_time_ms: number
  live_white_time_ms: number
  live_black_time_ms: number
  last_move_at: string | null
  draw_offer_by: string | null
  winner: 'w' | 'b' | 'draw' | null
  result_reason: string | null
  elo_delta_white: number
  elo_delta_black: number
  white_name?: string | null
  white_avatar?: string | null
  white_elo?: number | null
  black_name?: string | null
  black_avatar?: string | null
  black_elo?: number | null
  server_now?: string
}

export type OpenChessGame = {
  id: string
  invite_code: string
  time_control: string
  initial_seconds: number
  increment_seconds: number
  white_id: string | null
  black_id: string | null
  invited_user_id: string | null
  host_name: string
  host_avatar: string
  host_elo: number
  host_color: 'w' | 'b'
  created_at: string
}

export const SOLO_RETRY_COST = 25

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`)
  }
  return data as T
}

export const api = {
  // Auth & Profile
  me: () => apiFetch<SessionBundle>('/api/auth/me'),
  register: (body: { email: string; password: string; display_name: string }) =>
    apiFetch<SessionBundle>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    apiFetch<SessionBundle>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => apiFetch<SessionBundle>('/api/auth/logout', { method: 'POST', body: '{}' }),
  requestPasswordReset: (email: string) =>
    apiFetch<{ ok: boolean; message: string; dev_code?: string }>('/api/auth/reset-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  confirmPasswordReset: (body: { email: string; code: string; password: string }) =>
    apiFetch<SessionBundle>('/api/auth/reset-confirm', { method: 'POST', body: JSON.stringify(body) }),

  updateProfile: (body: {
    display_name?: string
    avatar_url?: string
    age?: number | null
    bio?: string
    theme?: 'dark' | 'light' | 'system'
    board_theme?: BoardThemeId
  }) => apiFetch<SessionBundle>('/api/profile', { method: 'PUT', body: JSON.stringify(body) }),

  heartbeat: (status: 'online' | 'seeking' | 'in_game' = 'online') =>
    apiFetch<{ ok: boolean }>('/api/presence', { method: 'POST', body: JSON.stringify({ status }) }),
  activePlayers: () => apiFetch<{ count: number; players: ActivePlayer[] }>('/api/presence/active'),

  // Trivia
  getQuestions: (mode: TriviaMode, language: LanguageCode, level: number | null, limit = 10) => {
    const qs = new URLSearchParams({ mode, language, limit: String(limit) })
    if (mode === 'solo' && level) qs.set('level', String(level))
    return apiFetch<{ pool_key: string; exhausted: boolean; replay?: boolean; questions: GameQuestion[] }>(
      `/api/trivia/questions?${qs.toString()}`,
    )
  },
  submitAnswer: (body: {
    question_id: string
    mode: TriviaMode
    level: number | null
    attempt_id?: string
    answer: string
    idempotency_key: string
    streak?: number
    response_ms?: number
  }) =>
    apiFetch<{
      correct: boolean
      correct_answer: string
      explanation: string | null
      duplicate: boolean
      speed_tier?: 'lightning' | 'fast' | 'normal'
      speed_bonus?: number
      streak_bonus?: number
      coins_awarded: number
      coins_remaining: number
    }>('/api/trivia/answer', { method: 'POST', body: JSON.stringify(body) }),

  useHint: (body: {
    question_id: string
    hint_type: 'eliminate' | 'clue'
    already_eliminated?: number[]
    idempotency_key: string
  }) =>
    apiFetch<{
      hint_type: string
      cost: number
      coins_remaining: number
      eliminated_option?: number | null
      clue?: string | null
    }>('/api/trivia/hint', { method: 'POST', body: JSON.stringify(body) }),

  finishSoloLevel: (language: LanguageCode, level: number, question_ids: string[]) =>
    apiFetch<{
      completed: boolean
      passed: boolean
      first_time_pass: boolean
      score: number
      bonus_coins: number
      coins: number
      new_current_level: number
      levels_completed: number
    }>('/api/trivia/solo/finish', {
      method: 'POST',
      body: JSON.stringify({ language, level, question_ids }),
    }),

  unlockSoloRetry: (language: LanguageCode, level: number) =>
    apiFetch<{ coins_remaining: number; questions: GameQuestion[] }>('/api/trivia/solo/retry', {
      method: 'POST',
      body: JSON.stringify({ language, level }),
    }),

  startCommunity: (language: LanguageCode) =>
    apiFetch<{
      attempt: { id: string; language: LanguageCode; started_at: string; expires_at: string; score: number; answered_count: number }
      questions: GameQuestion[]
      coins: number
    }>('/api/trivia/community/start', { method: 'POST', body: JSON.stringify({ language }) }),

  finishCommunity: (attempt_id: string) =>
    apiFetch<{
      attempt_id: string
      score: number
      answered_count: number
      rank: number
      total_players: number
      coins: number
    }>('/api/trivia/community/finish', { method: 'POST', body: JSON.stringify({ attempt_id }) }),

  triviaLeaderboard: (language: LanguageCode = 'en') =>
    apiFetch<{ language: string; entries: CommunityLeaderboardEntry[] }>(
      `/api/trivia/leaderboard?language=${language}`,
    ),

  // Friend Trivia
  createFriend: (language: LanguageCode = 'en') =>
    apiFetch<{ challenge: FriendChallenge }>('/api/friend/create', {
      method: 'POST',
      body: JSON.stringify({ language }),
    }),
  joinFriend: (invite_code: string) =>
    apiFetch<{ challenge: FriendChallenge }>('/api/friend/join', {
      method: 'POST',
      body: JSON.stringify({ invite_code }),
    }),
  startFriend: (challenge_id: string) =>
    apiFetch<{ challenge: FriendChallenge }>('/api/friend/start', {
      method: 'POST',
      body: JSON.stringify({ challenge_id }),
    }),
  cancelFriend: (challenge_id: string) =>
    apiFetch<{ cancelled: boolean }>('/api/friend/cancel', {
      method: 'POST',
      body: JSON.stringify({ challenge_id }),
    }),
  getFriendState: (challenge_id: string) =>
    apiFetch<{ challenge: FriendChallenge | null; next_position: number; server_now?: string }>(
      `/api/friend/${challenge_id}`,
    ),
  getFriendQuestion: (challenge_id: string, position: number) =>
    apiFetch<{ question: GameQuestion; position: number; expires_at: string }>(
      `/api/friend/${challenge_id}/question?position=${position}`,
    ),
  submitFriendAnswer: (challenge_id: string, position: number, answer: string) =>
    apiFetch<{ correct: boolean; correct_answer?: string; score: number; duplicate: boolean; expires_at: string }>(
      `/api/friend/${challenge_id}/answer`,
      { method: 'POST', body: JSON.stringify({ position, answer }) },
    ),
  finishFriend: (challenge_id: string) =>
    apiFetch<{
      challenge_id: string
      creator_score: number
      opponent_score: number
      winner_id: string | null
      coins_awarded: number
      coins: number
      you_won: boolean
      tie: boolean
    }>(`/api/friend/${challenge_id}/finish`, { method: 'POST', body: '{}' }),

  // Chess Arena
  chessLobby: () =>
    apiFetch<{
      open_games: OpenChessGame[]
      active_players: ActivePlayer[]
      my_active_game: ChessGameRecord | null
      leaderboard: ChessLeaderboardEntry[]
    }>('/api/chess/lobby'),

  chessQuickMatch: (time_control: string, any_speed = false) =>
    apiFetch<{ game: ChessGameRecord }>('/api/chess/quick-match', {
      method: 'POST',
      body: JSON.stringify({ time_control, any_speed }),
    }),

  chessChallenge: (body: {
    mode?: 'online' | 'private'
    time_control?: string
    preferred_color?: 'w' | 'b' | 'random'
    target_user_id?: string | null
  }) => apiFetch<{ game: ChessGameRecord }>('/api/chess/challenge', { method: 'POST', body: JSON.stringify(body) }),

  chessJoin: (body: { game_id?: string; invite_code?: string }) =>
    apiFetch<{ game: ChessGameRecord }>('/api/chess/join', { method: 'POST', body: JSON.stringify(body) }),

  chessCancel: (game_id: string) =>
    apiFetch<{ cancelled: boolean }>('/api/chess/cancel', { method: 'POST', body: JSON.stringify({ game_id }) }),

  chessGetGame: (game_id: string) => apiFetch<{ game: ChessGameRecord }>(`/api/chess/${game_id}`),

  chessMove: (game_id: string, body: { from: string; to: string; promotion?: string }) =>
    apiFetch<{ game: ChessGameRecord }>(`/api/chess/${game_id}/move`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  chessAction: (game_id: string, action: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw') =>
    apiFetch<{ game: ChessGameRecord }>(`/api/chess/${game_id}/action`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  chessAiResult: (difficulty: 'rookie' | 'club' | 'tactician' | 'master', outcome: 'win' | 'draw' | 'loss') =>
    apiFetch<{ coins_awarded: number; coins: number }>('/api/chess/ai-result', {
      method: 'POST',
      body: JSON.stringify({ difficulty, outcome }),
    }),

  chessLeaderboard: () => apiFetch<{ entries: ChessLeaderboardEntry[] }>('/api/chess/leaderboard'),

  // Core Text Chat & WebRTC Full-Duplex Voice Signaling
  chatGet: (roomId: string, afterIso?: string | null) => {
    const qs = afterIso ? `?after=${encodeURIComponent(afterIso)}` : ''
    return apiFetch<{
      room_id: string
      messages: ChatMessage[]
      voice_peers: VoicePeer[]
      server_now: string
    }>(`/api/chat/${encodeURIComponent(roomId)}${qs}`)
  },

  chatSend: (roomId: string, body: string, kind: 'text' | 'reaction' = 'text') =>
    apiFetch<{ message: ChatMessage }>(`/api/chat/${encodeURIComponent(roomId)}`, {
      method: 'POST',
      body: JSON.stringify({ body, kind }),
    }),

  rtcPoll: (roomId: string, afterId: number, inVoice: boolean) =>
    apiFetch<{
      room_id: string
      voice_peers: VoicePeer[]
      signals: RtcSignalRecord[]
      last_signal_id: number
    }>(`/api/rtc/${encodeURIComponent(roomId)}?after_id=${afterId}&in_voice=${inVoice ? '1' : '0'}`),

  rtcAction: (
    roomId: string,
    body: {
      action: 'join' | 'leave' | 'mute' | 'signal'
      muted?: boolean
      target_id?: string | null
      kind?: 'offer' | 'answer' | 'ice'
      payload?: Record<string, unknown>
    },
  ) =>
    apiFetch<{
      ok: boolean
      voice_peers?: VoicePeer[]
      signals?: RtcSignalRecord[]
      last_signal_id?: number
    }>(`/api/rtc/${encodeURIComponent(roomId)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
}
