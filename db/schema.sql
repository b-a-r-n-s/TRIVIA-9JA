-- TRIVIA 9JA + Chess Arena — Neon PostgreSQL Schema
-- Idempotent: safe to run multiple times on a fresh or existing Neon branch.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (supports instant guest accounts + email/password upgrade)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  password_hash TEXT,
  is_guest BOOLEAN NOT NULL DEFAULT true,
  reset_token_hash TEXT,
  reset_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Player Profiles + Live Presence
CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Naija Player',
  username TEXT UNIQUE,
  avatar_url TEXT DEFAULT 'emoji:eagle',
  age INT CHECK (age IS NULL OR (age >= 13 AND age <= 100)),
  bio TEXT DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'system')),
  board_theme TEXT NOT NULL DEFAULT 'auto',
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ha', 'yo', 'ig')),
  presence_status TEXT NOT NULL DEFAULT 'online' CHECK (presence_status IN ('online', 'seeking', 'in_game', 'offline')),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_last_seen ON profiles (last_seen_at DESC);

-- 3. Unified Player Progress (Trivia + Chess ELO)
CREATE TABLE IF NOT EXISTS player_progress (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  coins INT NOT NULL DEFAULT 150,
  current_level INT NOT NULL DEFAULT 1,
  levels_completed INT NOT NULL DEFAULT 0,
  total_correct INT NOT NULL DEFAULT 0,
  total_answered INT NOT NULL DEFAULT 0,
  chess_elo INT NOT NULL DEFAULT 1200,
  chess_wins INT NOT NULL DEFAULT 0,
  chess_losses INT NOT NULL DEFAULT 0,
  chess_draws INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_progress_chess_elo ON player_progress (chess_elo DESC);

-- 4. Trivia Questions Bank
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ha', 'yo', 'ig')),
  mode TEXT NOT NULL CHECK (mode IN ('solo', 'community', 'friend')),
  level INT,
  question_type TEXT NOT NULL DEFAULT 'multiple_choice',
  category TEXT NOT NULL DEFAULT 'Nigeria',
  prompt TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_answer TEXT NOT NULL,
  clue TEXT,
  explanation TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_lookup ON questions (mode, language, level) WHERE active = true;
CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_unique_prompt ON questions (mode, language, COALESCE(level, 0), md5(prompt));

-- 5. Recorded Trivia Answers (idempotent + tracks seen pool)
CREATE TABLE IF NOT EXISTS user_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  level INT,
  attempt_id UUID,
  selected_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  coins_awarded INT NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_answers_pool ON user_answers (user_id, mode, level, answered_at DESC);

-- 6. Solo Level Retry Unlocks
CREATE TABLE IF NOT EXISTS solo_level_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'en',
  level INT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_solo_resets_user ON solo_level_resets (user_id, language, level, reset_at DESC);

-- 7. Hint Idempotency Ledger
CREATE TABLE IF NOT EXISTS hint_usages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  hint_type TEXT NOT NULL CHECK (hint_type IN ('eliminate', 'clue')),
  cost INT NOT NULL,
  result_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Community Ranked Attempts
CREATE TABLE IF NOT EXISTS community_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'en',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ,
  score INT NOT NULL DEFAULT 0,
  answered_count INT NOT NULL DEFAULT 0,
  question_ids UUID[] NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_community_attempts_board ON community_attempts (language, finished_at, score DESC);

-- 9. Private Friend Trivia Matches
CREATE TABLE IF NOT EXISTS friend_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code TEXT UNIQUE NOT NULL,
  creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opponent_id UUID REFERENCES users(id) ON DELETE SET NULL,
  language TEXT NOT NULL DEFAULT 'en',
  duration_seconds INT NOT NULL DEFAULT 90,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'ready', 'active', 'completed', 'cancelled')),
  question_ids UUID[] NOT NULL DEFAULT '{}',
  started_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  creator_score INT NOT NULL DEFAULT 0,
  opponent_score INT NOT NULL DEFAULT 0,
  winner_id UUID,
  reward_paid BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_friend_challenges_code ON friend_challenges (invite_code);

CREATE TABLE IF NOT EXISTS friend_challenge_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID NOT NULL REFERENCES friend_challenges(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INT NOT NULL,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  selected_answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (challenge_id, user_id, position)
);

-- 10. Live Chess Arena Games (Open Matchmaking + Direct Challenges + Private Links)
CREATE TABLE IF NOT EXISTS chess_games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code TEXT UNIQUE,
  mode TEXT NOT NULL DEFAULT 'online' CHECK (mode IN ('online', 'private')),
  time_control TEXT NOT NULL DEFAULT '3+2',
  initial_seconds INT NOT NULL DEFAULT 180,
  increment_seconds INT NOT NULL DEFAULT 2,
  white_id UUID REFERENCES users(id) ON DELETE SET NULL,
  black_id UUID REFERENCES users(id) ON DELETE SET NULL,
  invited_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'abandoned')),
  fen TEXT NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  pgn TEXT NOT NULL DEFAULT '',
  moves JSONB NOT NULL DEFAULT '[]'::jsonb,
  white_time_ms INT NOT NULL DEFAULT 180000,
  black_time_ms INT NOT NULL DEFAULT 180000,
  last_move_at TIMESTAMPTZ,
  draw_offer_by UUID,
  winner TEXT CHECK (winner IS NULL OR winner IN ('w', 'b', 'draw')),
  result_reason TEXT,
  elo_delta_white INT NOT NULL DEFAULT 0,
  elo_delta_black INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chess_games_lobby ON chess_games (status, mode, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chess_games_players ON chess_games (white_id, black_id, updated_at DESC);

-- 11. Core App-Wide Text Chat (Global Lounge, Chess Match Rooms, Trivia Rooms, Private Voice Rooms)
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'reaction', 'system')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages (room_id, created_at DESC);

-- 12. Full-Duplex WebRTC Voice Presence & Signaling (Zero-API-Key P2P Voice)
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

