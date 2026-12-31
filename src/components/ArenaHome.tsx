import { ArrowRight, Brain, Crown, Swords, Trophy, Users } from 'lucide-react'
import type { ActivePlayer, SessionBundle } from '../lib/api'
import { renderAvatar } from './ChessPieces'

export function ArenaHome({
  session,
  activePlayers,
  onGoTrivia,
  onStartSolo,
  onStartCommunity,
  onStartFriendTrivia,
  onGoChess,
  onQuickMatchChess,
  onChallengePlayer,
  onGoRankings,
}: {
  session: SessionBundle
  activePlayers: ActivePlayer[]
  onGoTrivia: () => void
  onStartSolo: () => void
  onStartCommunity: () => void
  onStartFriendTrivia: () => void
  onGoChess: () => void
  onQuickMatchChess: () => void
  onChallengePlayer: (userId: string) => void
  onGoRankings: () => void
}) {
  const accuracy = session.progress.total_answered
    ? Math.round((session.progress.total_correct / session.progress.total_answered) * 100)
    : 0
  const othersOnline = activePlayers.filter(p => !p.is_self)

  return (
    <div>
      {/* Editorial Hero */}
      <section className="home-hero">
        <div>
          <span className="eyebrow">NIGERIAN KNOWLEDGE &amp; TACTICAL CHESS</span>
          <h1 className="h1-hero">
            Sharpen the mind.
            <br />
            Outplay the room.
          </h1>
          <p className="lede">
            Master 10 progressive levels of Nigerian history, culture, and science—or jump straight
            into Blitz Chess against our tactical AI and live active players.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary" onClick={onStartSolo}>
              <Brain size={17} /> Play Solo Trivia <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn-brass" onClick={onGoChess}>
              <Crown size={17} /> Enter Chess Arena <ArrowRight size={16} />
            </button>
          </div>
        </div>

        <div className="stats-strip" aria-label="Your Arena Record">
          <div className="stat-tile">
            <span>Trivia Level</span>
            <strong>{Math.min(session.progress.current_level, 10)} / 10</strong>
          </div>
          <div className="stat-tile">
            <span>Accuracy</span>
            <strong>{accuracy}%</strong>
          </div>
          <div className="stat-tile">
            <span>Chess ELO</span>
            <strong>{session.progress.chess_elo}</strong>
          </div>
        </div>
      </section>

      {/* Two Flagship Pillars */}
      <section className="pillars-grid" aria-label="Game Pillars">
        <article className="pillar-card">
          <div>
            <div className="pillar-head">
              <span className="eyebrow">01 / TRIVIA 9JA</span>
              <span className="pillar-tag emerald">10 LEVELS + RANKED</span>
            </div>
            <div className="pillar-body" style={{ marginTop: 18 }}>
              <h2>Nigerian Trivia Arena</h2>
              <p>
                Race the 2-minute clock across 10 curated mastery levels with real explanations and
                lifelines, climb the national Community leaderboard, or duel a friend for 90 seconds.
              </p>
            </div>
          </div>
          <div className="pillar-actions">
            <button type="button" className="btn btn-primary" onClick={onGoTrivia}>
              Open Trivia Hub <ArrowRight size={15} />
            </button>
            <button type="button" className="btn btn-secondary" onClick={onStartCommunity}>
              <Trophy size={15} /> Community Ranked
            </button>
            <button type="button" className="btn btn-secondary" onClick={onStartFriendTrivia}>
              <Users size={15} /> Friend Duel
            </button>
          </div>
        </article>

        <article className="pillar-card">
          <div>
            <div className="pillar-head">
              <span className="eyebrow brass">02 / TACTICAL CHESS</span>
              <span className="pillar-tag brass">AI + LIVE ONLINE</span>
            </div>
            <div className="pillar-body" style={{ marginTop: 18 }}>
              <h2>Live Chess Studio</h2>
              <p>
                Play sleek, distraction-free chess against four AI tiers (800–2000 ELO) or pair
                instantly with active players online with Blitz &amp; Rapid clocks and ELO ratings.
              </p>
            </div>
          </div>
          <div className="pillar-actions">
            <button type="button" className="btn btn-brass" onClick={onQuickMatchChess}>
              <Swords size={15} /> Quick Match 3+2
            </button>
            <button type="button" className="btn btn-secondary" onClick={onGoChess}>
              Play vs Computer / Lobby <ArrowRight size={15} />
            </button>
          </div>
        </article>
      </section>

      {/* Live Online Presence + Rankings Teaser */}
      <section className="home-lower">
        <div className="panel">
          <div className="section-header">
            <div>
              <span className="eyebrow">LIVE ARENA</span>
              <h3 className="h3-card" style={{ marginTop: 4 }}>
                Active Players Online ({activePlayers.length})
              </h3>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onGoChess}>
              Open Lobby
            </button>
          </div>

          {othersOnline.length === 0 ? (
            <div className="active-row">
              <div className="active-user">
                <div className="avatar-circle md">{renderAvatar(session.profile.avatar_url)}</div>
                <div className="active-user-meta">
                  <strong>{session.profile.display_name} (You)</strong>
                  <small>
                    <span className="status-dot" /> Online · {session.progress.chess_elo} ELO
                  </small>
                </div>
              </div>
              <button type="button" className="btn btn-brass btn-sm" onClick={onQuickMatchChess}>
                Seek Match
              </button>
            </div>
          ) : (
            <div className="active-list">
              {othersOnline.slice(0, 5).map(player => (
                <div key={player.user_id} className="active-row">
                  <div className="active-user">
                    <div className="avatar-circle md">{renderAvatar(player.avatar_url)}</div>
                    <div className="active-user-meta">
                      <strong>{player.display_name}</strong>
                      <small>
                        <span className={`status-dot ${player.presence_status}`} />
                        {player.presence_status === 'seeking'
                          ? 'Seeking match'
                          : player.presence_status === 'in_game'
                            ? 'In game'
                            : 'Online'}{' '}
                        · {player.chess_elo} ELO
                      </small>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onChallengePlayer(player.user_id)}
                  >
                    Challenge
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18 }}>
          <div>
            <span className="eyebrow brass">NATIONAL STANDINGS</span>
            <h3 className="h3-card" style={{ marginTop: 4 }}>
              Two Leaderboards, One Identity
            </h3>
            <p className="muted" style={{ margin: '10px 0 0', fontSize: 14 }}>
              Every Community Trivia sprint and rated online Chess match counts toward your unified
              player profile and earns coins for lifelines and retries.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={onGoRankings}>
              <Trophy size={15} /> View Rankings <ArrowRight size={15} />
            </button>
            <button type="button" className="btn btn-secondary" onClick={onStartFriendTrivia}>
              Invite a Friend
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
