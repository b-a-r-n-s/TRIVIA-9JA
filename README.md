# TRIVIA 9JA — Nigerian Trivia & Live Chess Arena

**Afro-Modern Tactical Studio** combining progressive Nigerian knowledge trivia with a real-time Chess studio, powered by **Neon PostgreSQL** and **Vercel Serverless Functions**.

## Features

- **Trivia 9ja**
  - **Solo Mastery (10 Levels):** 100+ curated Nigerian questions across History, Culture, Geography, Civics, Science, Arts, Sports & Constitutional Law, with contextual clues, answer explanations, working lifelines (`Eliminate` & `Clue`), paid retry unlocks, and unlimited replay of completed levels.
  - **Community Ranked:** 3-minute competitive sprint feeding directly into the live national leaderboard with instant rank calculation.
  - **Play with a Friend:** 90-second head-to-head private trivia duels with shareable invite links (`?trivia=CODE`), QR codes, and clean lobby cancellation.
- **Live Chess Studio**
  - **Play vs Computer (AI):** 4 Alpha-Beta tactical tiers — Rookie (800), Club (1200), Tactician (1600), and Master (2000) — with customizable clocks, Staunton SVG pieces, promotion modal, PGN copy, X share cards, and coin rewards.
  - **Play vs Anyone Active:** Live active-players directory, instant Quick Match auto-pairing (`1+0`, `3+2`, `5+0`, `10+0`), direct player challenges, private invite links & QR codes (`?chess=CODE`), server-validated moves & Fisher increment clocks, draw offers, resignations, and live Chess ELO leaderboard.
- **Unified Neon Backend & Auth**
  - Built-in HTTP-only JWT cookie sessions (`jose` + `bcryptjs`) — instant guest play that upgrades seamlessly into a full email/password account while keeping all coins, levels, avatar, and Chess ELO.
  - Single catch-all Vercel serverless function (`api/[...route].ts`) for Hobby-plan compatibility.
  - Dual themes (**Dark Studio** & **Warm Ivory Daylight**) and synthesized Web Audio sound FX.

## Environment Variables (Vercel / Local)

Copy `.env.example` to `.env`:

```env
DATABASE_URL="postgresql://neondb_owner:...@ep-xxxx.neon.tech/neondb?sslmode=require"
AUTH_SECRET="<random-32-byte-hex-secret>"
```

## Database Setup & Supabase Lift-and-Shift

### Option A: Fresh Neon Setup
```bash
DATABASE_URL="postgresql://..." npm run db:setup
```
Applies `db/schema.sql` and seeds `db/seed.sql` idempotently.

### Option B: Migrate Existing Data from Supabase to Neon
Use your Supabase **Session Pooler** URI (IPv4) and your Neon `DATABASE_URL`:
```bash
SUPABASE_DB_URL="postgresql://postgres.<ref>:<pass>@aws-...pooler.supabase.com:5432/postgres" \
DATABASE_URL="postgresql://<user>:<pass>@ep-....neon.tech/neondb?sslmode=require" \
npm run migrate:supabase
```

## Local Development

```bash
npm install
DATABASE_URL="postgresql://..." npm run dev
```

Vite serves both the React frontend and `/api/*` on `http://localhost:5173`.
