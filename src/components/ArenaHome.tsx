import { useState } from 'react'
import { ArrowUpRight, ChevronDown, ChevronUp, Crown, Radio, Swords } from 'lucide-react'
import type { ActivePlayer, SessionBundle } from '../lib/api'
import type { RenderTier } from '../three/deviceTier'
import { renderAvatar } from './ChessPieces'

export function ArenaHome({
  session,
  theme,
  tier,
  activePlayers,
  onStartSolo,
  onGoChess,
  onQuickMatchChess,
  onChallengePlayer,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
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
      {/* Left: Pure Editorial Typography floating over the open 100vw 3D world */}
      <div className="hero-copy">
        <div className="hero-season">
          <span className="status-dot" />
          SEASON 01 · NIGERIAN INTELLECT &amp; 3D CHESS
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
          Intellectual Nigerian trivia meets sculpted 3D chess. Outthink our tactical AI or duel
          active players live.
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn btn-primary" onClick={onStartSolo}>
            PLAY TRIVIA <ArrowUpRight size={17} />
          </button>
          <button type="button" className="btn btn-brass" onClick={onGoChess}>
            <Crown size={16} /> ENTER 3D CHESS
          </button>
          <button type="button" className="btn btn-secondary" onClick={onQuickMatchChess}>
            <Swords size={15} /> {activePlayers.length} ACTIVE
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

      <span className="hero-orbit-hint">
        {tier === 'css' ? 'CSS 3D LITE MODE' : 'DRAG ANYWHERE TO ORBIT 3D SCENE'}
      </span>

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
