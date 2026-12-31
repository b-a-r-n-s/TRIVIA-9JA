import { useEffect, useState } from 'react'
import { ArrowRight, Bot, Crown, Link2, Swords, Users } from 'lucide-react'
import {
  api,
  type ActivePlayer,
  type ChessGameRecord,
  type OpenChessGame,
  type SessionBundle,
} from '../lib/api'
import { AI_LEVELS, type AiDifficulty } from '../lib/chessAi'
import { ChessBoard, type LocalAiConfig } from './ChessBoard'
import { renderAvatar } from './ChessPieces'

const ONLINE_TIME_CONTROLS = [
  { id: '1+0', label: 'Bullet' },
  { id: '3+2', label: 'Blitz' },
  { id: '5+0', label: 'Blitz' },
  { id: '10+0', label: 'Rapid' },
]

const AI_TIME_CONTROLS = [
  { id: 'untimed', label: 'Untimed', sec: 0, inc: 0 },
  { id: '3+2', label: '3+2', sec: 180, inc: 2 },
  { id: '5+0', label: '5+0', sec: 300, inc: 0 },
  { id: '10+0', label: '10+0', sec: 600, inc: 0 },
]

export function ChessArena({
  session,
  theme,
  tier,
  initialInviteCode,
  initialTargetUserId,
  autoQuickMatch,
  onClearAutoActions,
  onCoinsChange,
  onSessionRefresh,
  onInMatchChange,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
  tier: import('../three/deviceTier').RenderTier
  initialInviteCode?: string | null
  initialTargetUserId?: string | null
  autoQuickMatch?: boolean
  onClearAutoActions: () => void
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onInMatchChange?: (inMatch: boolean) => void
}) {
  const [activeOnlineGame, setActiveOnlineGame] = useState<ChessGameRecord | null>(null)
  const [activeAiConfig, setActiveAiConfig] = useState<LocalAiConfig | null>(null)
  const [aiSessionKey, setAiSessionKey] = useState(0)

  // Lobby state
  const [openGames, setOpenGames] = useState<OpenChessGame[]>([])
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([])
  const [onlineTc, setOnlineTc] = useState('3+2')
  const [joinCode, setJoinCode] = useState('')

  // AI setup state
  const [aiDiff, setAiDiff] = useState<AiDifficulty>('club')
  const [aiColor, setAiColor] = useState<'w' | 'b' | 'random'>('w')
  const [aiTc, setAiTc] = useState('3+2')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshLobby = async () => {
    try {
      const data = await api.chessLobby()
      setOpenGames(data.open_games)
      setActivePlayers(data.active_players)
      if (data.my_active_game && !activeOnlineGame && !activeAiConfig) {
        // Keep available for resume or auto-resume if active
        if (data.my_active_game.status === 'active') {
          setActiveOnlineGame(data.my_active_game)
        }
      }
    } catch {}
  }

  useEffect(() => {
    onInMatchChange?.(Boolean(activeOnlineGame || activeAiConfig))
    return () => onInMatchChange?.(false)
  }, [activeOnlineGame, activeAiConfig, onInMatchChange])

  useEffect(() => {
    if (activeOnlineGame || activeAiConfig) return
    void refreshLobby()
    const id = window.setInterval(() => void refreshLobby(), 3500)
    return () => window.clearInterval(id)
  }, [activeOnlineGame, activeAiConfig])

  // Handle deep-link ?chess=CODE, Quick Match shortcut, or direct player challenge
  useEffect(() => {
    if (initialInviteCode) {
      onClearAutoActions()
      void (async () => {
        setBusy(true)
        try {
          const res = await api.chessJoin({ invite_code: initialInviteCode })
          setActiveOnlineGame(res.game)
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Could not join chess invite.')
        } finally {
          setBusy(false)
        }
      })()
    } else if (initialTargetUserId) {
      onClearAutoActions()
      void handleChallengePlayer(initialTargetUserId)
    } else if (autoQuickMatch) {
      onClearAutoActions()
      void handleQuickMatch('3+2')
    }
  }, [initialInviteCode, initialTargetUserId, autoQuickMatch])

  const handleQuickMatch = async (tc = onlineTc) => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.chessQuickMatch(tc)
      setActiveOnlineGame(res.game)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start matchmaking.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreatePrivate = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.chessChallenge({ mode: 'private', time_control: onlineTc, preferred_color: 'random' })
      setActiveOnlineGame(res.game)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create private chess match.')
    } finally {
      setBusy(false)
    }
  }

  const handleChallengePlayer = async (targetUserId: string) => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.chessChallenge({
        mode: 'online',
        time_control: onlineTc,
        preferred_color: 'random',
        target_user_id: targetUserId,
      })
      setActiveOnlineGame(res.game)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send chess challenge.')
    } finally {
      setBusy(false)
    }
  }

  const handleJoinOpen = async (gameId: string) => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.chessJoin({ game_id: gameId })
      setActiveOnlineGame(res.game)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join open game.')
    } finally {
      setBusy(false)
    }
  }

  const handleJoinByCode = async () => {
    if (joinCode.trim().length < 6) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.chessJoin({ invite_code: joinCode.trim() })
      setActiveOnlineGame(res.game)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invite code not found.')
    } finally {
      setBusy(false)
    }
  }

  const startAiGame = (override?: LocalAiConfig) => {
    const tcObj = AI_TIME_CONTROLS.find(t => t.id === aiTc) ?? AI_TIME_CONTROLS[1]
    const resolvedColor: 'w' | 'b' =
      override?.playerColor ?? (aiColor === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : aiColor)
    setAiSessionKey(k => k + 1)
    setActiveAiConfig(
      override ?? {
        difficulty: aiDiff,
        playerColor: resolvedColor,
        initialSeconds: tcObj.sec,
        incrementSeconds: tcObj.inc,
      },
    )
  }

  if (activeOnlineGame) {
    return (
      <ChessBoard
        key={activeOnlineGame.id}
        session={session}
        theme={theme}
        tier={tier}
        onlineGame={activeOnlineGame}
        onCoinsChange={onCoinsChange}
        onSessionRefresh={onSessionRefresh}
        onExit={() => {
          setActiveOnlineGame(null)
          void refreshLobby()
        }}
      />
    )
  }

  if (activeAiConfig) {
    return (
      <ChessBoard
        key={`ai-${aiSessionKey}`}
        session={session}
        theme={theme}
        tier={tier}
        aiConfig={activeAiConfig}
        onCoinsChange={onCoinsChange}
        onSessionRefresh={onSessionRefresh}
        onStartNewAi={cfg => startAiGame(cfg)}
        onExit={() => setActiveAiConfig(null)}
      />
    )
  }

  const othersOnline = activePlayers.filter(p => !p.is_self)
  const joinableGames = openGames.filter(
    g => g.white_id !== session.user.id && g.black_id !== session.user.id,
  )

  return (
    <div>
      <div className="section-header" style={{ flexWrap: 'wrap' }}>
        <div>
          <span className="eyebrow brass">TACTICAL CHESS STUDIO</span>
          <h1 className="h2-section" style={{ marginTop: 4 }}>
            Play Computer or Anyone Active.
          </h1>
        </div>
        <span className="pillar-tag brass">
          <Crown size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
          YOUR RATING: {session.progress.chess_elo} ELO ({session.progress.chess_wins}W-{session.progress.chess_losses}L)
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="chess-hub-grid">
        {/* Left: Play vs Anyone Active (Online Matchmaking + Live Lobby) */}
        <section className="panel">
          <div className="section-header" style={{ marginBottom: 6 }}>
            <div>
              <span className="eyebrow">01 / LIVE MULTIPLAYER</span>
              <h2 className="h3-card" style={{ marginTop: 4 }}>
                Play vs Active Players
              </h2>
            </div>
            <Swords size={20} color="var(--emerald-hi)" />
          </div>
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            Auto-pair instantly with an active player or send a private link &amp; QR code to challenge anyone on X.
          </p>

          <div className="tc-grid">
            {ONLINE_TIME_CONTROLS.map(tc => (
              <button
                key={tc.id}
                type="button"
                className={`tc-btn ${onlineTc === tc.id ? 'active' : ''}`}
                onClick={() => setOnlineTc(tc.id)}
              >
                <strong>{tc.id}</strong>
                <small>{tc.label}</small>
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void handleQuickMatch(onlineTc)}
            >
              <Swords size={16} /> {busy ? 'Matching…' : `Quick Match (${onlineTc})`}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={handleCreatePrivate}>
              <Link2 size={15} /> Private Link
            </button>
          </div>

          {/* Join private code */}
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <input
              className="input"
              maxLength={8}
              placeholder="Have a chess invite code?"
              value={joinCode}
              onChange={e => setJoinCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
              style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
            />
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || joinCode.trim().length < 6}
              onClick={handleJoinByCode}
            >
              Join
            </button>
          </div>

          {/* Open Seeks & Active Online Players */}
          <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <span className="eyebrow">OPEN CHALLENGES ({joinableGames.length})</span>
              <span className="muted" style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                {activePlayers.length} ONLINE NOW
              </span>
            </div>

            {joinableGames.length > 0 && (
              <div className="active-list" style={{ marginBottom: 14 }}>
                {joinableGames.map(g => (
                  <div key={g.id} className="active-row" style={{ borderColor: 'var(--emerald)' }}>
                    <div className="active-user">
                      <div className="avatar-circle md">{renderAvatar(g.host_avatar)}</div>
                      <div className="active-user-meta">
                        <strong>
                          {g.host_name}{' '}
                          {g.invited_user_id === session.user.id && (
                            <span style={{ color: 'var(--brass-hi)' }}>· Challenged You!</span>
                          )}
                        </strong>
                        <small>
                          <span className="status-dot seeking" />
                          {g.time_control} · {g.host_elo} ELO
                        </small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busy}
                      onClick={() => void handleJoinOpen(g.id)}
                    >
                      Accept
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="section-header" style={{ marginBottom: 10 }}>
              <span className="eyebrow">ACTIVE PLAYERS IN ARENA</span>
              <Users size={15} color="var(--ink-muted)" />
            </div>

            {othersOnline.length === 0 ? (
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                No other players are idle in the lobby right this second—tap <strong>Quick Match</strong> or{' '}
                <strong>Private Link</strong> to open a live board and invite a friend, or sharpen up vs our AI on the right.
              </p>
            ) : (
              <div className="active-list">
                {othersOnline.slice(0, 6).map(player => (
                  <div key={player.user_id} className="active-row">
                    <div className="active-user">
                      <div className="avatar-circle md">{renderAvatar(player.avatar_url)}</div>
                      <div className="active-user-meta">
                        <strong>{player.display_name}</strong>
                        <small>
                          <span className={`status-dot ${player.presence_status}`} />
                          {player.presence_status} · {player.chess_elo} ELO
                        </small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => void handleChallengePlayer(player.user_id)}
                    >
                      Challenge
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Play vs Computer (AI Studio) */}
        <section className="panel">
          <div className="section-header" style={{ marginBottom: 6 }}>
            <div>
              <span className="eyebrow brass">02 / PRACTICE &amp; EARN COINS</span>
              <h2 className="h3-card" style={{ marginTop: 4 }}>
                Play vs Computer
              </h2>
            </div>
            <Bot size={20} color="var(--brass)" />
          </div>
          <p className="muted" style={{ fontSize: 14, margin: 0 }}>
            Test openings and tactics against four Alpha-Beta AI personalities. Beat higher tiers to earn up to +40 coins.
          </p>

          <div className="diff-grid">
            {(Object.keys(AI_LEVELS) as AiDifficulty[]).map(key => {
              const info = AI_LEVELS[key]
              return (
                <button
                  key={key}
                  type="button"
                  className={`diff-card ${aiDiff === key ? 'active' : ''}`}
                  onClick={() => setAiDiff(key)}
                >
                  <div className="diff-card-head">
                    <strong>{info.label}</strong>
                    <span>{info.elo}</span>
                  </div>
                  <p>{info.tagline}</p>
                </button>
              )
            })}
          </div>

          <div className="field">
            <label>Play as</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[
                { id: 'w' as const, label: 'White ♔' },
                { id: 'random' as const, label: 'Random' },
                { id: 'b' as const, label: 'Black ♚' },
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  className={`tc-btn ${aiColor === opt.id ? 'active' : ''}`}
                  onClick={() => setAiColor(opt.id)}
                >
                  <strong style={{ fontSize: 13 }}>{opt.label}</strong>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Clock</label>
            <div className="tc-grid" style={{ margin: 0 }}>
              {AI_TIME_CONTROLS.map(tc => (
                <button
                  key={tc.id}
                  type="button"
                  className={`tc-btn ${aiTc === tc.id ? 'active' : ''}`}
                  onClick={() => setAiTc(tc.id)}
                >
                  <strong style={{ fontSize: 13 }}>{tc.label}</strong>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-brass btn-block"
            style={{ marginTop: 18 }}
            onClick={() => startAiGame()}
          >
            Start vs {AI_LEVELS[aiDiff].label} (+{AI_LEVELS[aiDiff].reward} coins) <ArrowRight size={16} />
          </button>
        </section>
      </div>
    </div>
  )
}
