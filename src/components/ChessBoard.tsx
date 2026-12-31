import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  Box,
  Check,
  Copy,
  Flag,
  Grid2x2,
  Handshake,
  RefreshCw,
  RotateCcw,
  Share2,
  XCircle,
} from 'lucide-react'
import { api, type ChessGameRecord, type ChessMoveRecord, type SessionBundle } from '../lib/api'
import { AI_LEVELS, chooseAiMove, type AiDifficulty } from '../lib/chessAi'
import { sfx } from '../lib/sound'
import type { RenderTier } from '../three/deviceTier'
import { ErrorBoundary3D } from '../three/ErrorBoundary3D'
import { ChessPieceSvg, renderAvatar } from './ChessPieces'

const PlayableChess3D = lazy(() =>
  import('../three/PlayableChess3D').then(m => ({ default: m.PlayableChess3D })),
)

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

const PIECE_SCORE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 }
const PIECE_GLYPH: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' }

function formatClock(ms: number): string {
  const safe = Math.max(0, ms)
  const totalSec = Math.ceil(safe / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (safe < 10_000 && safe > 0) return `0:0${(safe / 1000).toFixed(1)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function computeCaptured(moves: ChessMoveRecord[]) {
  const whiteCaptured: string[] = []
  const blackCaptured: string[] = []
  let wScore = 0
  let bScore = 0
  for (const m of moves) {
    if (!m.captured) continue
    if (m.color === 'w') {
      whiteCaptured.push(m.captured)
      wScore += PIECE_SCORE[m.captured] || 0
    } else {
      blackCaptured.push(m.captured)
      bScore += PIECE_SCORE[m.captured] || 0
    }
  }
  return { whiteCaptured, blackCaptured, advantage: wScore - bScore }
}

export type LocalAiConfig = {
  difficulty: AiDifficulty
  playerColor: 'w' | 'b'
  initialSeconds: number
  incrementSeconds: number
}

export function ChessBoard({
  session,
  theme,
  tier,
  onlineGame: initialOnlineGame,
  aiConfig,
  onCoinsChange,
  onSessionRefresh,
  onExit,
  onStartNewAi,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
  tier: RenderTier
  onlineGame?: ChessGameRecord | null
  aiConfig?: LocalAiConfig | null
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onExit: () => void
  onStartNewAi?: (cfg: LocalAiConfig) => void
}) {
  const isOnline = Boolean(initialOnlineGame)
  const [onlineGame, setOnlineGame] = useState<ChessGameRecord | null>(initialOnlineGame || null)

  // 1-tap 3D Isometric <-> 2D Top-Down Tactical view switcher (defaults to 3D when WebGL is active)
  const [boardView, setBoardView] = useState<'3d' | '2d'>(() => (tier === 'css' ? '2d' : '3d'))

  // Local AI state
  const [localFen, setLocalFen] = useState(() => new Chess().fen())
  const [localMoves, setLocalMoves] = useState<ChessMoveRecord[]>([])
  const [localWhiteMs, setLocalWhiteMs] = useState((aiConfig?.initialSeconds ?? 0) * 1000)
  const [localBlackMs, setLocalBlackMs] = useState((aiConfig?.initialSeconds ?? 0) * 1000)
  const [localOutcome, setLocalOutcome] = useState<{ winner: 'w' | 'b' | 'draw'; reason: string } | null>(null)
  const [aiThinking, setAiThinking] = useState(false)
  const [aiRewardNote, setAiRewardNote] = useState<string | null>(null)

  const [displayWhiteMs, setDisplayWhiteMs] = useState(initialOnlineGame?.live_white_time_ms ?? 180_000)
  const [displayBlackMs, setDisplayBlackMs] = useState(initialOnlineGame?.live_black_time_ms ?? 180_000)

  const [selectedSq, setSelectedSq] = useState<Square | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null)
  const [flipped, setFlipped] = useState(() => {
    if (initialOnlineGame) return initialOnlineGame.black_id === session.user.id
    return aiConfig?.playerColor === 'b'
  })
  const [busyMove, setBusyMove] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedState, setCopiedState] = useState<'code' | 'link' | 'pgn' | null>(null)
  const [qrUrl, setQrUrl] = useState<string | null>(null)

  const lastMoveCountRef = useRef<number>(initialOnlineGame?.moves?.length ?? 0)
  const aiRewardSentRef = useRef(false)
  const moveListRef = useRef<HTMLDivElement>(null)

  const currentFen = isOnline ? onlineGame?.fen || new Chess().fen() : localFen
  const moves = isOnline ? onlineGame?.moves || [] : localMoves
  const chess = useMemo(() => new Chess(currentFen), [currentFen])
  const turn = chess.turn()

  const playerColor: 'w' | 'b' | null = isOnline
    ? onlineGame?.white_id === session.user.id
      ? 'w'
      : onlineGame?.black_id === session.user.id
        ? 'b'
        : null
    : aiConfig?.playerColor ?? 'w'

  const isGameOver = isOnline ? onlineGame?.status === 'completed' || onlineGame?.status === 'abandoned' : Boolean(localOutcome)
  const isWaiting = isOnline && onlineGame?.status === 'waiting'
  const isMyTurn = !isGameOver && !isWaiting && playerColor === turn && !aiThinking

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  useEffect(() => {
    if (tier === 'css' && boardView === '3d') setBoardView('2d')
  }, [tier, boardView])

  useEffect(() => {
    if (moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight
    }
  }, [moves.length])

  useEffect(() => {
    if (!isWaiting || !onlineGame?.invite_code) {
      setQrUrl(null)
      return
    }
    const url = `${window.location.origin}/?chess=${onlineGame.invite_code}`
    void QRCode.toDataURL(url, { width: 148, margin: 1 }).then(setQrUrl).catch(() => {})
  }, [isWaiting, onlineGame?.invite_code])

  useEffect(() => {
    if (!isOnline || !onlineGame?.id || onlineGame.status === 'completed' || onlineGame.status === 'abandoned') return
    let active = true
    const id = window.setInterval(async () => {
      try {
        const res = await api.chessGetGame(onlineGame.id)
        if (!active) return
        const fresh = res.game
        const prevLen = lastMoveCountRef.current
        const nextLen = fresh.moves?.length ?? 0
        if (nextLen > prevLen) {
          lastMoveCountRef.current = nextLen
          const latest = fresh.moves[nextLen - 1]
          const nextBoard = new Chess(fresh.fen)
          if (nextBoard.isCheckmate()) sfx.victory()
          else if (nextBoard.inCheck()) sfx.chessCheck()
          else if (latest?.captured) sfx.chessCapture()
          else sfx.chessMove()
        }
        setOnlineGame(fresh)
        setDisplayWhiteMs(fresh.live_white_time_ms)
        setDisplayBlackMs(fresh.live_black_time_ms)
        if (fresh.black_id === session.user.id && fresh.status === 'active' && prevLen === 0) {
          setFlipped(true)
        }
        if (fresh.status === 'completed') onSessionRefresh()
      } catch {}
    }, 1200)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [isOnline, onlineGame?.id, onlineGame?.status, session.user.id, onSessionRefresh])

  useEffect(() => {
    if (!isOnline || !onlineGame || onlineGame.status !== 'active' || !onlineGame.last_move_at) return
    const syncAt = Date.now()
    const baseW = onlineGame.live_white_time_ms
    const baseB = onlineGame.live_black_time_ms
    const activeTurn = new Chess(onlineGame.fen).turn()
    const id = window.setInterval(() => {
      const elapsed = Date.now() - syncAt
      if (activeTurn === 'w') setDisplayWhiteMs(Math.max(0, baseW - elapsed))
      else setDisplayBlackMs(Math.max(0, baseB - elapsed))
    }, 100)
    return () => window.clearInterval(id)
  }, [isOnline, onlineGame?.status, onlineGame?.fen, onlineGame?.live_white_time_ms, onlineGame?.live_black_time_ms, onlineGame?.last_move_at])

  useEffect(() => {
    if (isOnline || !aiConfig || aiConfig.initialSeconds === 0 || localOutcome) return
    const id = window.setInterval(() => {
      if (turn === 'w') {
        setLocalWhiteMs(prev => {
          if (prev <= 100) {
            setLocalOutcome({ winner: 'b', reason: 'timeout' })
            return 0
          }
          return prev - 100
        })
      } else {
        setLocalBlackMs(prev => {
          if (prev <= 100) {
            setLocalOutcome({ winner: 'w', reason: 'timeout' })
            return 0
          }
          return prev - 100
        })
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [isOnline, aiConfig, turn, localOutcome])

  useEffect(() => {
    if (isOnline || !aiConfig || localOutcome) return
    if (turn === aiConfig.playerColor) return
    setAiThinking(true)
    const delay = aiConfig.difficulty === 'rookie' ? 320 : 420
    const t = window.setTimeout(() => {
      const move = chooseAiMove(localFen, aiConfig.difficulty)
      if (!move) {
        setAiThinking(false)
        return
      }
      const next = new Chess(localFen)
      const applied = next.move(move)
      if (applied) {
        if (next.isCheckmate()) sfx.victory()
        else if (next.inCheck()) sfx.chessCheck()
        else if (applied.captured) sfx.chessCapture()
        else sfx.chessMove()

        setLocalFen(next.fen())
        setLocalMoves(prev => [
          ...prev,
          {
            san: applied.san,
            from: applied.from,
            to: applied.to,
            color: applied.color,
            piece: applied.piece,
            captured: applied.captured || null,
          },
        ])
        if (aiConfig.incrementSeconds > 0) {
          if (applied.color === 'w') setLocalWhiteMs(ms => ms + aiConfig.incrementSeconds * 1000)
          else setLocalBlackMs(ms => ms + aiConfig.incrementSeconds * 1000)
        }
        checkLocalGameOver(next, applied.color)
      }
      setAiThinking(false)
    }, delay)
    return () => window.clearTimeout(t)
  }, [isOnline, aiConfig, localFen, turn, localOutcome])

  useEffect(() => {
    if (isOnline || !aiConfig || !localOutcome || aiRewardSentRef.current) return
    aiRewardSentRef.current = true
    const outcome =
      localOutcome.winner === 'draw'
        ? 'draw'
        : localOutcome.winner === aiConfig.playerColor
          ? 'win'
          : 'loss'
    void api
      .chessAiResult(aiConfig.difficulty, outcome)
      .then(res => {
        onCoinsChange(res.coins)
        if (res.coins_awarded > 0) setAiRewardNote(`+${res.coins_awarded} coins earned`)
      })
      .catch(() => {})
  }, [isOnline, aiConfig, localOutcome, onCoinsChange])

  function checkLocalGameOver(board: Chess, lastMover: 'w' | 'b') {
    if (board.isCheckmate()) setLocalOutcome({ winner: lastMover, reason: 'checkmate' })
    else if (board.isStalemate()) setLocalOutcome({ winner: 'draw', reason: 'stalemate' })
    else if (board.isThreefoldRepetition()) setLocalOutcome({ winner: 'draw', reason: 'repetition' })
    else if (board.isInsufficientMaterial()) setLocalOutcome({ winner: 'draw', reason: 'insufficient material' })
    else if (board.isDraw()) setLocalOutcome({ winner: 'draw', reason: 'draw' })
  }

  const legalTargets = useMemo(() => {
    if (!selectedSq || !isMyTurn) return new Map<Square, boolean>()
    const map = new Map<Square, boolean>()
    for (const m of chess.moves({ square: selectedSq, verbose: true })) {
      map.set(m.to as Square, Boolean(m.captured))
    }
    return map
  }, [chess, selectedSq, isMyTurn])

  const executeMove = async (from: Square, to: Square, promotion = 'q') => {
    setSelectedSq(null)
    setPendingPromo(null)
    setError(null)

    if (!isOnline) {
      const next = new Chess(localFen)
      const applied = next.move({ from, to, promotion })
      if (!applied) return
      if (next.isCheckmate()) sfx.victory()
      else if (next.inCheck()) sfx.chessCheck()
      else if (applied.captured) sfx.chessCapture()
      else sfx.chessMove()

      setLocalFen(next.fen())
      setLocalMoves(prev => [
        ...prev,
        {
          san: applied.san,
          from: applied.from,
          to: applied.to,
          color: applied.color,
          piece: applied.piece,
          captured: applied.captured || null,
        },
      ])
      if (aiConfig && aiConfig.incrementSeconds > 0) {
        if (applied.color === 'w') setLocalWhiteMs(ms => ms + aiConfig.incrementSeconds * 1000)
        else setLocalBlackMs(ms => ms + aiConfig.incrementSeconds * 1000)
      }
      checkLocalGameOver(next, applied.color)
      return
    }

    if (!onlineGame || busyMove) return
    setBusyMove(true)
    try {
      const res = await api.chessMove(onlineGame.id, { from, to, promotion })
      lastMoveCountRef.current = res.game.moves?.length ?? 0
      const latest = res.game.moves?.[res.game.moves.length - 1]
      const nextBoard = new Chess(res.game.fen)
      if (nextBoard.isCheckmate()) sfx.victory()
      else if (nextBoard.inCheck()) sfx.chessCheck()
      else if (latest?.captured) sfx.chessCapture()
      else sfx.chessMove()

      setOnlineGame(res.game)
      setDisplayWhiteMs(res.game.live_white_time_ms)
      setDisplayBlackMs(res.game.live_black_time_ms)
      if (res.game.status === 'completed') onSessionRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Move could not be played.')
    } finally {
      setBusyMove(false)
    }
  }

  const handleSquareClick = (sq: Square) => {
    if (!isMyTurn || busyMove) return
    const piece = chess.get(sq)

    if (selectedSq && legalTargets.has(sq)) {
      const movingPiece = chess.get(selectedSq)
      const isPromo =
        movingPiece?.type === 'p' &&
        ((movingPiece.color === 'w' && sq[1] === '8') || (movingPiece.color === 'b' && sq[1] === '1'))
      if (isPromo) {
        setPendingPromo({ from: selectedSq, to: sq })
        return
      }
      void executeMove(selectedSq, sq)
      return
    }

    if (piece && piece.color === playerColor) {
      setSelectedSq(sq === selectedSq ? null : sq)
    } else {
      setSelectedSq(null)
    }
  }

  const handleOnlineAction = async (action: 'resign' | 'offer_draw' | 'accept_draw' | 'decline_draw') => {
    if (!onlineGame) return
    setError(null)
    try {
      const res = await api.chessAction(onlineGame.id, action)
      setOnlineGame(res.game)
      if (res.game.status === 'completed') onSessionRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    }
  }

  const handleCancelWaiting = async () => {
    if (onlineGame && onlineGame.status === 'waiting') {
      await api.chessCancel(onlineGame.id).catch(() => {})
    }
    onExit()
  }

  const copyHelper = async (type: 'code' | 'link' | 'pgn', value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedState(type)
      window.setTimeout(() => setCopiedState(null), 2000)
    } catch {
      setError('Could not copy automatically.')
    }
  }

  const shareOnX = () => {
    const winner = isOnline ? onlineGame?.winner : localOutcome?.winner
    const reason = isOnline ? onlineGame?.result_reason : localOutcome?.reason
    const vsLabel = isOnline
      ? onlineGame?.white_id === session.user.id
        ? onlineGame?.black_name || 'a live challenger'
        : onlineGame?.white_name || 'a live challenger'
      : `TRIVIA 9JA ${AI_LEVELS[aiConfig!.difficulty].label} AI (${AI_LEVELS[aiConfig!.difficulty].elo})`
    const outcomeText =
      winner === 'draw'
        ? `Drew against ${vsLabel} (${reason})`
        : winner === playerColor
          ? `Won by ${reason} against ${vsLabel} in ${Math.ceil(moves.length / 2)} moves!`
          : `Played a sharp ${Math.ceil(moves.length / 2)}-move match against ${vsLabel}`
    const text = `♟️ ${outcomeText} on TRIVIA 9JA 3D Chess Studio.\n\nPlay live:`
    window.open(
      `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(window.location.origin)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const lastMove = moves[moves.length - 1] || null
  const inCheckKingSq = useMemo(() => {
    if (!chess.inCheck()) return null
    const board = chess.board()
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c]
        if (p && p.type === 'k' && p.color === turn) return `${FILES[c]}${RANKS[r]}` as Square
      }
    }
    return null
  }, [chess, turn])

  const captured = useMemo(() => computeCaptured(moves), [moves])
  const displayRanks = flipped ? [...RANKS].reverse() : RANKS
  const displayFiles = flipped ? [...FILES].reverse() : FILES
  const topColor: 'w' | 'b' = flipped ? 'w' : 'b'
  const bottomColor: 'w' | 'b' = flipped ? 'b' : 'w'

  const getPlayerBanner = (color: 'w' | 'b') => {
    if (isOnline && onlineGame) {
      const isWhite = color === 'w'
      return {
        name: isWhite
          ? onlineGame.white_name || (onlineGame.white_id ? 'White' : 'Waiting…')
          : onlineGame.black_name || (onlineGame.black_id ? 'Black' : 'Waiting…'),
        avatar: isWhite ? onlineGame.white_avatar : onlineGame.black_avatar,
        sub: `${isWhite ? onlineGame.white_elo ?? 1200 : onlineGame.black_elo ?? 1200} ELO`,
        ms: isWhite ? displayWhiteMs : displayBlackMs,
        showClock: true,
        cap: isWhite ? captured.whiteCaptured : captured.blackCaptured,
        adv: isWhite ? captured.advantage : -captured.advantage,
      }
    }
    const isHuman = color === aiConfig?.playerColor
    const ai = AI_LEVELS[aiConfig?.difficulty ?? 'club']
    return {
      name: isHuman ? session.profile.display_name : `${ai.label} Bot`,
      avatar: isHuman ? session.profile.avatar_url : 'emoji:knight',
      sub: isHuman ? `${session.progress.chess_elo} ELO` : `${ai.elo} AI`,
      ms: color === 'w' ? localWhiteMs : localBlackMs,
      showClock: (aiConfig?.initialSeconds ?? 0) > 0,
      cap: color === 'w' ? captured.whiteCaptured : captured.blackCaptured,
      adv: color === 'w' ? captured.advantage : -captured.advantage,
    }
  }

  const topPlayer = getPlayerBanner(topColor)
  const bottomPlayer = getPlayerBanner(bottomColor)

  const movePairs: Array<{ num: number; white?: string; black?: string }> = []
  for (let i = 0; i < moves.length; i += 2) {
    movePairs.push({ num: i / 2 + 1, white: moves[i]?.san, black: moves[i + 1]?.san })
  }

  if (isWaiting && onlineGame) {
    const shareLink = `${window.location.origin}/?chess=${onlineGame.invite_code}`
    return (
      <div className="panel result-card">
        <span className="eyebrow brass">
          {onlineGame.mode === 'private' ? 'PRIVATE 3D CHESS INVITE' : 'SEEKING LIVE OPPONENT'}
        </span>
        <h2 className="h2-section" style={{ marginTop: 8 }}>
          Waiting for opponent…
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          Time control: <strong>{onlineGame.time_control}</strong>. Share the link or QR code below—the
          3D board launches automatically when they join.
        </p>

        {onlineGame.invite_code && (
          <div className="invite-box">
            <span className="invite-code-text">{onlineGame.invite_code}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => copyHelper('code', onlineGame.invite_code!)}
              >
                {copiedState === 'code' ? <Check size={14} /> : <Copy size={14} />}
                {copiedState === 'code' ? 'Copied' : 'Code'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => copyHelper('link', shareLink)}
              >
                {copiedState === 'link' ? <Check size={14} /> : <Share2 size={14} />}
                {copiedState === 'link' ? 'Copied' : 'Link'}
              </button>
            </div>
          </div>
        )}

        {qrUrl && (
          <div className="qr-wrap">
            <img src={qrUrl} alt="Chess match invite QR" width={144} height={144} />
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelWaiting}>
            <XCircle size={15} /> Cancel Seek
          </button>
        </div>
      </div>
    )
  }

  const finalWinner = isOnline ? onlineGame?.winner : localOutcome?.winner
  const finalReason = isOnline ? onlineGame?.result_reason : localOutcome?.reason
  const myEloDelta =
    isOnline && onlineGame
      ? playerColor === 'w'
        ? onlineGame.elo_delta_white
        : onlineGame.elo_delta_black
      : 0

  return (
    <div>
      <div className="stage-bar" style={{ maxWidth: 1020, margin: '0 auto 14px', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          <ArrowLeft size={16} /> Chess Arena
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="pillar-tag brass">
            {isOnline ? `LIVE ${onlineGame?.time_control}` : `VS ${AI_LEVELS[aiConfig!.difficulty].label.toUpperCase()} AI`}
          </span>

          {/* 1-tap 3D Isometric <-> 2D Top-Down Tactical Switch */}
          <div className="view-mode-switch" role="group" aria-label="Board view mode">
            <button
              type="button"
              className={`view-mode-btn ${boardView === '3d' ? 'active' : ''}`}
              disabled={tier === 'css'}
              onClick={() => setBoardView('3d')}
              title={tier === 'css' ? 'Switch quality to 3D or Lite in top bar to enable 3D board' : '3D Isometric Board'}
            >
              <Box size={13} /> 3D
            </button>
            <button
              type="button"
              className={`view-mode-btn ${boardView === '2d' ? 'active' : ''}`}
              onClick={() => setBoardView('2d')}
              title="Fast 2D Top-Down Tactical Board"
            >
              <Grid2x2 size={13} /> 2D
            </button>
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setFlipped(f => !f)}>
            <RefreshCw size={14} /> Flip
          </button>
        </div>
      </div>

      <div className="chess-play-layout">
        <div className="board-column">
          {/* Top Player Clock Bar */}
          <div className={`player-clock-bar ${!isGameOver && turn === topColor ? 'active-turn' : ''}`}>
            <div className="active-user">
              <div className="avatar-circle md">{renderAvatar(topPlayer.avatar)}</div>
              <div className="active-user-meta">
                <strong>
                  {topPlayer.name} {aiThinking && topColor !== playerColor ? '· thinking…' : ''}
                </strong>
                <div className="captured-row">
                  <span>{topPlayer.sub}</span>
                  {topPlayer.cap.length > 0 && (
                    <span>
                      · {topPlayer.cap.map((p, i) => <span key={i}>{PIECE_GLYPH[p] || ''}</span>)}
                      {topPlayer.adv > 0 ? ` +${topPlayer.adv}` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {topPlayer.showClock && (
              <div
                className={`clock-readout ${
                  !isGameOver && turn === topColor
                    ? topPlayer.ms < 15_000
                      ? 'low'
                      : 'running'
                    : ''
                }`}
              >
                {formatClock(topPlayer.ms)}
              </div>
            )}
          </div>

          {/* 3D Isometric Board OR 2D Top-Down Tactical Board */}
          <div style={{ position: 'relative' }}>
            {boardView === '3d' && tier !== 'css' ? (
              <ErrorBoundary3D
                fallback={
                  <div className="chess-3d-viewport" style={{ display: 'grid', placeItems: 'center', padding: 20, textAlign: 'center' }}>
                    <div>
                      <p className="muted" style={{ marginBottom: 12 }}>3D view temporarily unavailable.</p>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setBoardView('2d')}>
                        Switch to 2D Board
                      </button>
                    </div>
                  </div>
                }
              >
                <Suspense
                  fallback={
                    <div className="chess-3d-viewport" style={{ display: 'grid', placeItems: 'center' }}>
                      <span className="muted" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        Loading 3D board…
                      </span>
                    </div>
                  }
                >
                  <PlayableChess3D
                    fen={currentFen}
                    theme={theme}
                    tier={tier}
                    flipped={flipped}
                    selectedSq={selectedSq}
                    legalTargets={legalTargets}
                    lastMove={lastMove}
                    inCheckSq={inCheckKingSq}
                    onSquareClick={handleSquareClick}
                  />
                </Suspense>
              </ErrorBoundary3D>
            ) : (
              <div className="chess-board-wrap">
                <div className="chess-board-grid" role="grid" aria-label="2D Tactical Chessboard">
                  {displayRanks.map((rank, rIdx) =>
                    displayFiles.map((file, fIdx) => {
                      const sq = `${file}${rank}` as Square
                      const isDarkSq = (FILES.indexOf(file) + Number(rank)) % 2 === 1
                      const piece = chess.get(sq)
                      const isSelected = selectedSq === sq
                      const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq)
                      const isCheckSq = inCheckKingSq === sq
                      const isLegal = legalTargets.has(sq)
                      const isCaptureTarget = legalTargets.get(sq) === true

                      return (
                        <button
                          key={sq}
                          type="button"
                          className={`chess-square ${isDarkSq ? 'dark' : ''} ${isLast ? 'last-move' : ''} ${
                            isSelected ? 'selected' : ''
                          } ${isCheckSq ? 'in-check' : ''}`}
                          onClick={() => handleSquareClick(sq)}
                          aria-label={`Square ${sq}`}
                        >
                          {fIdx === 0 && <span className="coord-rank">{rank}</span>}
                          {rIdx === 7 && <span className="coord-file">{file}</span>}
                          {piece && <ChessPieceSvg type={piece.type} color={piece.color} />}
                          {isLegal && !isCaptureTarget && <span className="legal-dot" />}
                          {isLegal && isCaptureTarget && <span className="legal-capture-ring" />}
                        </button>
                      )
                    }),
                  )}
                </div>
              </div>
            )}

            {pendingPromo && playerColor && (
              <div className="promo-overlay">
                <div className="promo-picker">
                  <strong>Promote pawn</strong>
                  <div className="promo-buttons">
                    {(['q', 'r', 'b', 'n'] as const).map(p => (
                      <button
                        key={p}
                        type="button"
                        className="promo-btn"
                        onClick={() => void executeMove(pendingPromo.from, pendingPromo.to, p)}
                      >
                        <ChessPieceSvg type={p} color={playerColor} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Player Clock Bar */}
          <div className={`player-clock-bar ${!isGameOver && turn === bottomColor ? 'active-turn' : ''}`}>
            <div className="active-user">
              <div className="avatar-circle md">{renderAvatar(bottomPlayer.avatar)}</div>
              <div className="active-user-meta">
                <strong>{bottomPlayer.name}</strong>
                <div className="captured-row">
                  <span>{bottomPlayer.sub}</span>
                  {bottomPlayer.cap.length > 0 && (
                    <span>
                      · {bottomPlayer.cap.map((p, i) => <span key={i}>{PIECE_GLYPH[p] || ''}</span>)}
                      {bottomPlayer.adv > 0 ? ` +${bottomPlayer.adv}` : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {bottomPlayer.showClock && (
              <div
                className={`clock-readout ${
                  !isGameOver && turn === bottomColor
                    ? bottomPlayer.ms < 15_000
                      ? 'low'
                      : 'running'
                    : ''
                }`}
              >
                {formatClock(bottomPlayer.ms)}
              </div>
            )}
          </div>
        </div>

        {/* Right Floating HUD Sidebar */}
        <aside className="chess-sidebar">
          {isGameOver ? (
            <div className="panel" style={{ borderColor: 'var(--brass)' }}>
              <span className="eyebrow brass">GAME OVER · {(finalReason || 'finished').toUpperCase()}</span>
              <h3 className="h3-card" style={{ marginTop: 6 }}>
                {finalWinner === 'draw'
                  ? 'Drawn game.'
                  : finalWinner === playerColor
                    ? 'You won!'
                    : finalWinner === 'w'
                      ? 'White wins.'
                      : 'Black wins.'}
              </h3>
              {isOnline && myEloDelta !== 0 && (
                <p className="muted" style={{ margin: '6px 0 0', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                  Rating:{' '}
                  <strong style={{ color: myEloDelta > 0 ? 'var(--emerald-hi)' : 'var(--danger)' }}>
                    {myEloDelta > 0 ? `+${myEloDelta}` : myEloDelta} ELO
                  </strong>
                </p>
              )}
              {aiRewardNote && (
                <p style={{ margin: '6px 0 0', color: 'var(--brass-hi)', fontWeight: 700, fontSize: 13 }}>
                  {aiRewardNote}
                </p>
              )}
              <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
                <button type="button" className="btn btn-primary btn-block" onClick={shareOnX}>
                  <Share2 size={15} /> Share Result on X
                </button>
                {!isOnline && aiConfig && onStartNewAi ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-block"
                    onClick={() => onStartNewAi({ ...aiConfig })}
                  >
                    <RotateCcw size={15} /> Rematch vs {AI_LEVELS[aiConfig.difficulty].label}
                  </button>
                ) : (
                  <button type="button" className="btn btn-secondary btn-block" onClick={onExit}>
                    New Online Match
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="panel" style={{ padding: 18 }}>
              <span className="eyebrow">{isMyTurn ? 'YOUR MOVE' : 'OPPONENT TURN'}</span>
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 14 }}>
                {chess.inCheck()
                  ? `${turn === 'w' ? 'White' : 'Black'} is in check!`
                  : isMyTurn
                    ? 'Tap a piece to reveal legal squares.'
                    : isOnline
                      ? 'Waiting for opponent…'
                      : 'Engine calculating…'}
              </p>

              {isOnline && onlineGame?.draw_offer_by && onlineGame.draw_offer_by !== session.user.id && (
                <div className="alert alert-info" style={{ marginTop: 12 }}>
                  <strong>Opponent offered a draw.</strong>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleOnlineAction('accept_draw')}>
                      Accept
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleOnlineAction('decline_draw')}>
                      Decline
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="panel" style={{ padding: 18 }}>
            <div className="section-header" style={{ marginBottom: 10 }}>
              <span className="eyebrow">MOVE LOG ({moves.length})</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={moves.length === 0}
                onClick={() => copyHelper('pgn', chess.pgn() || moves.map(m => m.san).join(' '))}
              >
                {copiedState === 'pgn' ? <Check size={13} /> : <Copy size={13} />}
                {copiedState === 'pgn' ? 'Copied' : 'PGN'}
              </button>
            </div>
            <div className="move-list-box" ref={moveListRef}>
              {movePairs.length === 0 ? (
                <div className="muted" style={{ textAlign: 'center', paddingTop: 82 }}>
                  No moves yet. White to play.
                </div>
              ) : (
                movePairs.map(pair => (
                  <div key={pair.num} className="move-pair-row">
                    <span className="move-num">{pair.num}.</span>
                    <span>{pair.white || ''}</span>
                    <span>{pair.black || ''}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {!isGameOver && (
            <div style={{ display: 'flex', gap: 8 }}>
              {isOnline ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    disabled={onlineGame?.draw_offer_by === session.user.id}
                    onClick={() => void handleOnlineAction('offer_draw')}
                  >
                    <Handshake size={15} />
                    {onlineGame?.draw_offer_by === session.user.id ? 'Offered' : 'Draw'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => void handleOnlineAction('resign')}
                  >
                    <Flag size={15} /> Resign
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger btn-sm btn-block"
                  onClick={() =>
                    setLocalOutcome({
                      winner: aiConfig!.playerColor === 'w' ? 'b' : 'w',
                      reason: 'resignation',
                    })
                  }
                >
                  <Flag size={15} /> Resign Game
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
