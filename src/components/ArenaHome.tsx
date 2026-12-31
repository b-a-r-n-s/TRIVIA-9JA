import { useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronUp, Crown, Radio, Swords } from 'lucide-react'
import type { ActivePlayer, SessionBundle } from '../lib/api'
import type { RenderTier } from '../three/deviceTier'
import { renderAvatar } from './ChessPieces'

export function ArenaHome({
  session,
  tier,
  activePlayers,
  onStartSolo,
  onGoChess,
  onQuickMatchChess,
  onChallengePlayer,
}: {
  session: SessionBundle
  theme?: 'dark' | 'light'
  tier: RenderTier
  activePlayers: ActivePlayer[]
  onStartSolo: () => void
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
    <section className="hero-overlay-stage">
      <div className="hero-mobile-scrim" aria-hidden="true" />

      {/* Pure minimal copy floating cleanly over open 3D space */}
      <div className="hero-copy">
        <div className="hero-season">
          <span className="status-dot" />
          TRIVIA &amp; CHESS
        </div>

        <h1 className="hero-headline">
          PLAY
          <br />
          BEYOND.
        </h1>

        <p className="hero-sub">
          Nigerian trivia and live chess — solo, vs computer, or head-to-head.
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn btn-primary" onClick={onStartSolo}>
            Play Trivia <ArrowUpRight size={17} />
          </button>
          <button type="button" className="btn btn-brass" onClick={onGoChess}>
            <Crown size={16} /> Play Chess
          </button>
          <button type="button" className="btn btn-secondary" onClick={onQuickMatchChess}>
            <Swords size={15} /> {activePlayers.length} Online
          </button>
        </div>

        <div className="hero-metrics-inline" aria-label="Player stats">
          <div className="hero-metric">
            <strong>{Math.min(session.progress.current_level, 10)} / 10</strong>
            <span>Level</span>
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

      <span className="hero-orbit-hint">
        {tier === 'css' ? 'LITE 2D MODE' : 'DRAG TO ORBIT'}
      </span>

      {/* Floating Compact Live Players Ticker (Desktop bottom-right) */}
      <aside className="live-ticker-float" aria-label="Live active players">
        <button
          type="button"
          className="live-ticker-head"
          onClick={() => setTickerOpen(o => !o)}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
            <Radio size={13} color="var(--emerald-hi)" /> ONLINE ({activePlayers.length})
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
                  Play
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
