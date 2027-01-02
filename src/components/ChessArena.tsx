import { useEffect, useState } from 'react'
import { ArrowRight, Bot, ChevronDown, ChevronUp, Crown, Link2, Palette, Swords, Users } from 'lucide-react'
import {
  api,
  type ActivePlayer,
  type BoardThemeId,
  type ChessGameRecord,
  type OpenChessGame,
  type SessionBundle,
} from '../lib/api'
import { BOARD_THEMES } from '../lib/boardThemes'
import { AI_LEVELS, type AiDifficulty } from '../lib/chessAi'
import { ChessBoard, type LocalAiConfig } from './ChessBoard'
import { renderAvatar } from './ChessPieces'

const ONLINE_TIME_CONTROLS = [
  { id: '1+0', label: '1+0 · Bullet' },
  { id: '3+2', label: '3+2 · Blitz' },
  { id: '5+0', label: '5+0 · Blitz' },
  { id: '10+0', label: '10+0 · Rapid' },
]

const AI_TIME_CONTROLS = [
  { id: '3+2', label: '3+2 · Blitz', sec: 180, inc: 2 },
  { id: '5+0', label: '5+0 · Blitz', sec: 300, inc: 0 },
  { id: '10+0', label: '10+0 · Rapid', sec: 600, inc: 0 },
  { id: 'untimed', label: 'Untimed', sec: 0, inc: 0 },
]

export function ChessArena({
  session,
  theme,
  boardTheme,
  tier,
  initialInviteCode,
  initialTargetUserId,
  autoQuickMatch,
  exitMatchSignal,
  unreadComm = 0,
  voiceLive = false,
  onChangeBoardTheme,
  onActiveRoomChange,
  onOpenComm,
  onClearAutoActions,
  onCoinsChange,
  onSessionRefresh,
  onInMatchChange,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
  boardTheme: BoardThemeId
  tier: import('../three/deviceTier').RenderTier
  initialInviteCode?: string | null
  initialTargetUserId?: string | null
  autoQuickMatch?: boolean
  exitMatchSignal?: number
  unreadComm?: number
  voiceLive?: boolean
  onChangeBoardTheme: (next: BoardThemeId) => void
  onActiveRoomChange?: (room: { id: string; label: string } | null) => void
  onOpenComm?: () => void
  onClearAutoActions: () => void
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onInMatchChange?: (inMatch: boolean) => void
}) {
  const [tab, setTab] = useState<'online' | 'computer'>('online')
  const [showInviteBox, setShowInviteBox] = useState(false)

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
        if (data.my_active_game.status === 'active') {
          setActiveOnlineGame(data.my_active_game)
        }
      }
    } catch {}
  }

  // Exit active chess match when browser Back button triggers exitMatchSignal
  useEffect(() => {
    if (!exitMatchSignal) return
    setActiveOnlineGame(null)
    setActiveAiConfig(null)
  }, [exitMatchSignal])

  useEffect(() => {
    onInMatchChange?.(Boolean(activeOnlineGame || activeAiConfig))
    return () => onInMatchChange?.(false)
  }, [activeOnlineGame, activeAiConfig, onInMatchChange])

  // Sync live online chess room into core CommHub for match text + full-duplex voice
  useEffect(() => {
    if (activeOnlineGame) {
      onActiveRoomChange?.({ id: `chess:${activeOnlineGame.id}`, label: 'Chess Match Chat' })
    } else {
      onActiveRoomChange?.(null)
    }
    return () => onActiveRoomChange?.(null)
  }, [activeOnlineGame?.id, onActiveRoomChange])

  useEffect(() => {
    if (activeOnlineGame || activeAiConfig) return
    void refreshLobby()
    const id = window.setInterval(() => void refreshLobby(), 3500)
    return () => window.clearInterval(id)
  }, [activeOnlineGame, activeAiConfig])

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
    const tcObj = AI_TIME_CONTROLS.find(t => t.id === aiTc) ?? AI_TIME_CONTROLS[0]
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
        boardTheme={boardTheme}
        tier={tier}
        onlineGame={activeOnlineGame}
        unreadComm={unreadComm}
        voiceLive={voiceLive}
        onChangeBoardTheme={onChangeBoardTheme}
        onOpenComm={onOpenComm}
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
        boardTheme={boardTheme}
        tier={tier}
        aiConfig={activeAiConfig}
        unreadComm={unreadComm}
        voiceLive={voiceLive}
        onChangeBoardTheme={onChangeBoardTheme}
        onOpenComm={onOpenComm}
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
    <div className="chess-lobby-compact">
      <div className="section-header" style={{ flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <span className="eyebrow">CHESS</span>
          <h1 className="h2-section" style={{ marginTop: 4 }}>
            Play Chess.
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label className="board-picker-pill" title="Your personal board design">
            <Palette size={13} />
            <select
              aria-label="Personal board design"
              value={boardTheme}
              onChange={e => onChangeBoardTheme(e.target.value as BoardThemeId)}
            >
              {BOARD_THEMES.map(bt => (
                <option key={bt.id} value={bt.id}>
                  {bt.label}
                </option>
              ))}
            </select>
          </label>
          <span className="pillar-tag brass">
            <Crown size={12} style={{ marginRight: 5, verticalAlign: '-1px' }} />
            {session.progress.chess_elo} ELO
          </span>
        </div>
      </div>

      {/* Clean 2-tab mode switcher — keeps the screen focused and uncluttered */}
      <div className="segmented-tabs" role="tablist" aria-label="Chess mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'online'}
          className={`segmented-tab ${tab === 'online' ? 'active' : ''}`}
          onClick={() => setTab('online')}
        >
          <Swords size={15} /> Live Players
          {activePlayers.length > 0 && <span className="tab-count">{activePlayers.length}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'computer'}
          className={`segmented-tab ${tab === 'computer' ? 'active' : ''}`}
          onClick={() => setTab('computer')}
        >
          <Bot size={15} /> vs Computer
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {tab === 'online' ? (
        <section className="panel">
          <div className="compact-form-row">
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="online-tc-select">Time control</label>
              <select
                id="online-tc-select"
                className="studio-select"
                value={onlineTc}
                onChange={e => setOnlineTc(e.target.value)}
              >
                {ONLINE_TIME_CONTROLS.map(tc => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void handleQuickMatch(onlineTc)}
              style={{ alignSelf: 'end' }}
            >
              <Swords size={16} /> {busy ? 'Matching…' : 'Quick Match'}
            </button>
          </div>

          {/* Collapsible Private Invite / Join Code section */}
          <div className="collapsible-bar">
            <button
              type="button"
              className="collapsible-trigger"
              onClick={() => setShowInviteBox(v => !v)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Link2 size={14} /> Private link or invite code
              </span>
              {showInviteBox ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showInviteBox && (
              <div className="collapsible-content">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-block"
                  disabled={busy}
                  onClick={handleCreatePrivate}
                >
                  <Link2 size={14} /> Create Private Link &amp; QR
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    maxLength={8}
                    placeholder="Enter 6-letter code"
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
              </div>
            )}
          </div>

          {/* Open Challenges & Active Players */}
          <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <span className="eyebrow">ACTIVE NOW ({activePlayers.length})</span>
              <Users size={15} color="var(--ink-muted)" />
            </div>

            {joinableGames.length > 0 && (
              <div className="active-list" style={{ marginBottom: 10 }}>
                {joinableGames.map(g => (
                  <div key={g.id} className="active-row" style={{ borderColor: 'var(--emerald)' }}>
                    <div className="active-user">
                      <div className="avatar-circle md">{renderAvatar(g.host_avatar)}</div>
                      <div className="active-user-meta">
                        <strong>
                          {g.host_name}
                          {g.invited_user_id === session.user.id ? ' · Challenged you' : ''}
                        </strong>
                        <small>
                          <span className="status-dot seeking" /> {g.time_control} · {g.host_elo} ELO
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

            {othersOnline.length === 0 ? (
              <p className="muted" style={{ fontSize: 13, margin: 0 }}>
                No one else is waiting right now. Start a <strong>Quick Match</strong> or switch to{' '}
                <strong>vs Computer</strong>.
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
                          <span className={`status-dot ${player.presence_status}`} /> {player.chess_elo} ELO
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
      ) : (
        <section className="panel">
          <div className="compact-dropdown-grid">
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="ai-diff-select">Difficulty</label>
              <select
                id="ai-diff-select"
                className="studio-select"
                value={aiDiff}
                onChange={e => setAiDiff(e.target.value as AiDifficulty)}
              >
                {(Object.keys(AI_LEVELS) as AiDifficulty[]).map(k => (
                  <option key={k} value={k}>
                    {AI_LEVELS[k].label} ({AI_LEVELS[k].elo} ELO · +{AI_LEVELS[k].reward} coins)
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="ai-side-select">Play as</label>
              <select
                id="ai-side-select"
                className="studio-select"
                value={aiColor}
                onChange={e => setAiColor(e.target.value as 'w' | 'b' | 'random')}
              >
                <option value="w">White</option>
                <option value="random">Random</option>
                <option value="b">Black</option>
              </select>
            </div>

            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="ai-tc-select">Clock</label>
              <select
                id="ai-tc-select"
                className="studio-select"
                value={aiTc}
                onChange={e => setAiTc(e.target.value)}
              >
                {AI_TIME_CONTROLS.map(tc => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="muted" style={{ fontSize: 13, margin: '14px 0 18px' }}>
            {AI_LEVELS[aiDiff].tagline}.
          </p>

          <button type="button" className="btn btn-primary btn-block" onClick={() => startAiGame()}>
            Start Match vs {AI_LEVELS[aiDiff].label} <ArrowRight size={16} />
          </button>
        </section>
      )}
    </div>
  )
}
