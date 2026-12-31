import { lazy, Suspense, useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronUp, Crown, Radio, Swords } from 'lucide-react'
import type { ActivePlayer, SessionBundle } from '../lib/api'
import type { RenderTier } from '../three/deviceTier'
import { ErrorBoundary3D } from '../three/ErrorBoundary3D'
import { renderAvatar } from './ChessPieces'

const HeroScene3D = lazy(() =>
  import('../three/HeroScene3D').then(m => ({ default: m.HeroScene3D })),
)

export function ArenaHome({
  session,
  theme,
  tier,
  activePlayers,
  onStartSolo,
  onGoTrivia,
  onGoChess,
  onQuickMatchChess,
  onChallengePlayer,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
  tier: RenderTier
  activePlayers: ActivePlayer[]
  onStartSolo: () => void
  onGoTrivia: () => void
  onGoChess: () => void
  onQuickMatchChess: () => void
  onChallengePlayer: (userId: string) => void
}) {
  const [tickerOpen, setTickerOpen] = useState(true)
  const accuracy = session.progress.total_answered
    ? Math.round((session.progress.total_correct / session.progress.total_answered) * 100)
    : 0
  const others = activePlayers.filter(p => !p.is_self)

  return (
    <section className="hero-spatial">
      {/* Left: Monumental Spatial Typography & Tactile CTAs */}
      <div className="hero-copy">
        <div className="hero-season">
          <span className="status-dot" />
          SEASON 01 · NIGERIAN KNOWLEDGE &amp; 3D CHESS
        </div>

        <h1 className="hero-headline">
          {theme === 'dark' ? (
            <>
              PLAY
              <br />
              BEYOND.
            </>
          ) : (
            <>
              SHARP MINDS.
              <br />
              LIVE BOARDS.
            </>
          )}
        </h1>

        <p className="hero-sub">
          Where intellectual Nigerian trivia meets grandmaster 3D chess. Compete against tactical AI
          or active players online in real time.
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn btn-primary" onClick={onStartSolo}>
            PLAY TRIVIA <ArrowUpRight size={17} />
          </button>
          <button type="button" className="btn btn-brass" onClick={onGoChess}>
            <Crown size={16} /> LIVE CHESS
          </button>
          <button type="button" className="btn btn-secondary" onClick={onQuickMatchChess}>
            <Swords size={15} /> {activePlayers.length} ONLINE
          </button>
        </div>

        <div className="hero-metrics-inline" aria-label="Player stats">
          <div className="hero-metric">
            <strong>{Math.min(session.progress.current_level, 10)} / 10</strong>
            <span>Trivia Level</span>
          </div>
          <div className="hero-metric">
            <strong>{accuracy}%</strong>
            <span>Accuracy</span>
          </div>
          <div className="hero-metric">
            <strong>{session.progress.chess_elo}</strong>
            <span>Chess ELO</span>
          </div>
        </div>
      </div>

      {/* Right: Full-Bleed Lightweight Interactive 3D Diorama */}
      <div className="hero-3d-stage">
        <ErrorBoundary3D
          fallback={
            <div className="hero-css3d-stage" aria-hidden="true">
              <div className="css3d-board-slab" onClick={onGoChess}>
                {Array.from({ length: 16 }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`css3d-sq ${(Math.floor(idx / 4) + (idx % 4)) % 2 === 1 ? 'dark' : ''}`}
                  />
                ))}
                <div className="css3d-crystal">
                  <span>9J</span>
                </div>
              </div>
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="hero-css3d-stage" aria-hidden="true">
                <div className="css3d-board-slab">
                  {Array.from({ length: 16 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`css3d-sq ${(Math.floor(idx / 4) + (idx % 4)) % 2 === 1 ? 'dark' : ''}`}
                    />
                  ))}
                  <div className="css3d-crystal">
                    <span>9J</span>
                  </div>
                </div>
              </div>
            }
          >
            <HeroScene3D
              theme={theme}
              tier={tier}
              onSelectTrivia={onGoTrivia}
              onSelectChess={onGoChess}
            />
          </Suspense>
        </ErrorBoundary3D>
        <span className="hero-3d-caption">
          {tier === 'css' ? 'CSS 3D LITE MODE' : 'INTERACTIVE 3D · DRAG TO ORBIT'}
        </span>
      </div>

      {/* Floating Compact Live Challengers Ticker (Desktop bottom-right) */}
      <aside className="live-ticker-float" aria-label="Live active players">
        <button
          type="button"
          className="live-ticker-head"
          onClick={() => setTickerOpen(o => !o)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Radio size={13} color="var(--emerald-hi)" /> LIVE ARENA ({activePlayers.length})
          </span>
          {tickerOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>

        {tickerOpen && (
          <div className="live-ticker-body">
            {others.length === 0 ? (
              <div className="ticker-row">
                <div className="active-user">
                  <div className="avatar-circle">{renderAvatar(session.profile.avatar_url)}</div>
                  <div className="active-user-meta">
                    <strong>{session.profile.display_name}</strong>
                    <small>{session.progress.chess_elo} ELO · Online</small>
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onQuickMatchChess}>
                  Seek
                </button>
              </div>
            ) : (
              others.slice(0, 3).map(player => (
                <div key={player.user_id} className="ticker-row">
                  <div className="active-user">
                    <div className="avatar-circle">{renderAvatar(player.avatar_url)}</div>
                    <div className="active-user-meta">
                      <strong>{player.display_name}</strong>
                      <small>{player.chess_elo} ELO</small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onChallengePlayer(player.user_id)}
                  >
                    Play
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </aside>
    </section>
  )
}
