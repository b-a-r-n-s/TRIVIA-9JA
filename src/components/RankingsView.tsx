import { useEffect, useState } from 'react'
import { Crown, Trophy } from 'lucide-react'
import { api, type ChessLeaderboardEntry, type CommunityLeaderboardEntry } from '../lib/api'
import { renderAvatar } from './ChessPieces'

export function RankingsView({
  currentUserId,
  onStartCommunity,
  onStartChess,
}: {
  currentUserId: string
  onStartCommunity: () => void
  onStartChess: () => void
}) {
  const [tab, setTab] = useState<'trivia' | 'chess'>('trivia')
  const [triviaEntries, setTriviaEntries] = useState<CommunityLeaderboardEntry[]>([])
  const [chessEntries, setChessEntries] = useState<ChessLeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      try {
        const [t, c] = await Promise.all([api.triviaLeaderboard('en'), api.chessLeaderboard()])
        if (!active) return
        setTriviaEntries(t.entries)
        setChessEntries(c.entries)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  return (
    <div>
      <div className="section-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <span className="eyebrow">GLOBAL STANDINGS</span>
          <h1 className="h2-section" style={{ marginTop: 4 }}>
            Arena Leaderboards
          </h1>
        </div>
        <div className="studio-nav" style={{ display: 'flex' }}>
          <button
            type="button"
            className={`nav-tab ${tab === 'trivia' ? 'active' : ''}`}
            onClick={() => setTab('trivia')}
          >
            <Trophy size={15} /> Community Trivia
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'chess' ? 'active' : ''}`}
            onClick={() => setTab('chess')}
          >
            <Crown size={15} /> Chess ELO
          </button>
        </div>
      </div>

      {loading ? (
        <div className="panel result-card">
          <p className="muted">Loading live Neon standings…</p>
        </div>
      ) : tab === 'trivia' ? (
        triviaEntries.length === 0 ? (
          <div className="panel result-card">
            <h3 className="h3-card">No Community scores yet</h3>
            <p className="muted" style={{ margin: '8px auto 18px' }}>
              Complete a Community Ranked sprint to claim the #1 spot on the board.
            </p>
            <button type="button" className="btn btn-primary" onClick={onStartCommunity}>
              Play Community Ranked
            </button>
          </div>
        ) : (
          <div className="rank-table">
            {triviaEntries.map(entry => (
              <div
                key={entry.user_id}
                className={`rank-item ${entry.rank === 1 ? 'top-1' : ''}`}
                style={entry.user_id === currentUserId ? { borderColor: 'var(--emerald)' } : undefined}
              >
                <span className="rank-pos">#{entry.rank}</span>
                <div className="avatar-circle md">{renderAvatar(entry.avatar_url)}</div>
                <div>
                  <strong>
                    {entry.display_name || 'Player'}
                    {entry.user_id === currentUserId ? ' (You)' : ''}
                  </strong>
                  <div className="muted" style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                    {entry.games_played} {entry.games_played === 1 ? 'run' : 'runs'} · {entry.total_score} total pts
                  </div>
                </div>
                <span className="rank-score">{entry.score} / 10</span>
              </div>
            ))}
          </div>
        )
      ) : chessEntries.length === 0 ? (
        <div className="panel result-card">
          <h3 className="h3-card">No rated Chess matches yet</h3>
          <p className="muted" style={{ margin: '8px auto 18px' }}>
            Play an online Chess match against an active player to establish your ELO rating.
          </p>
          <button type="button" className="btn btn-brass" onClick={onStartChess}>
            Enter Chess Arena
          </button>
        </div>
      ) : (
        <div className="rank-table">
          {chessEntries.map(entry => (
            <div
              key={entry.user_id}
              className={`rank-item ${entry.rank === 1 ? 'top-1' : ''}`}
              style={entry.user_id === currentUserId ? { borderColor: 'var(--brass)' } : undefined}
            >
              <span className="rank-pos">#{entry.rank}</span>
              <div className="avatar-circle md">{renderAvatar(entry.avatar_url)}</div>
              <div>
                <strong>
                  {entry.display_name}
                  {entry.user_id === currentUserId ? ' (You)' : ''}
                </strong>
                <div className="muted" style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                  {entry.chess_wins}W · {entry.chess_draws}D · {entry.chess_losses}L
                </div>
              </div>
              <span className="rank-score" style={{ color: 'var(--brass-hi)' }}>
                {entry.chess_elo} ELO
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
