import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  AudioLines,
  Camera,
  Check,
  Copy,
  Flag,
  Grid2x2,
  Handshake,
  Headset,
  List,
  Mic,
  Palette,
  RefreshCw,
  RotateCcw,
  Share2,
  X,
  XCircle,
} from 'lucide-react'
import {
  api,
  type BoardThemeId,
  type ChessGameRecord,
  type ChessMoveRecord,
  type SessionBundle,
} from '../lib/api'
import { AI_LEVELS, chooseAiMove, type AiDifficulty } from '../lib/chessAi'
import {
  computeMaterialBalance,
  detectGameOutcome,
  getPremoveTargets,
  isPromotionMove,
  rebuildChess,
  resolveCastlingRookClick,
  resolveTimeoutOutcome,
} from '../lib/chessRules'
import { BOARD_THEMES, resolveBoardTheme } from '../lib/boardThemes'
import {
  createSpeechRecognizer,
  extractVoicePreview,
  isSpeechRecognitionSupported,
  parseVoiceChessAlternatives,
  type VoiceAccent,
  type VoicePace,
  type VoiceSensitivity,
} from '../lib/chessVoice'
import { getActiveVoiceSession, subscribeP2pEvents } from '../lib/webrtcVoice'
import { sfx } from '../lib/sound'
import { preferred3dTier, supportsWebGL, type RenderTier } from '../three/deviceTier'
import type { CameraPreset } from '../three/PlayableChess3D'
import { ErrorBoundary3D } from '../three/ErrorBoundary3D'
import { ChessPieceSvg, renderAvatar } from './ChessPieces'
import { MatchCommPanel } from './MatchCommPanel'

const PlayableChess3D = lazy(() =>
  import('../three/PlayableChess3D').then(m => ({ default: m.PlayableChess3D })),
)

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

const PIECE_GLYPH: Record<string, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' }

function formatClock(ms: number): string {
  const safe = Math.max(0, ms)
  const totalSec = Math.ceil(safe / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  if (safe < 10_000 && safe > 0) return `0:0${(safe / 1000).toFixed(1)}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function computeCaptured(moves: ChessMoveRecord[], chess: Chess) {
  const whiteCaptured: string[] = []
  const blackCaptured: string[] = []
  for (const m of moves) {
    if (!m.captured) continue
    if (m.color === 'w') whiteCaptured.push(m.captured)
    else blackCaptured.push(m.captured)
  }
  return { whiteCaptured, blackCaptured, advantage: computeMaterialBalance(chess) }
}

/** Realistic human-like AI thinking delay (ms) instead of instantaneous twitch replies */
function computeHumanAiDelay(difficulty: AiDifficulty, moveCount: number): number {
  const baseByDiff: Record<AiDifficulty, [number, number]> = {
    rookie: [900, 1350],
    club: [1050, 1550],
    tactician: [1150, 1750],
    master: [1250, 1900],
  }
  const [minMs, maxMs] = baseByDiff[difficulty]
  const openingFactor = moveCount < 6 ? 0.78 : 1
  const raw = minMs + Math.random() * (maxMs - minMs)
  return Math.round(raw * openingFactor)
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
  boardTheme,
  tier,
  onlineGame: initialOnlineGame,
  aiConfig,
  unreadComm = 0,
  voiceLive = false,
  onChangeBoardTheme,
  onOpenComm,
  onCoinsChange,
  onSessionRefresh,
  onExit,
  onStartNewAi,
}: {
  session: SessionBundle
  theme: 'dark' | 'light'
  boardTheme: BoardThemeId
  tier: RenderTier
  onlineGame?: ChessGameRecord | null
  aiConfig?: LocalAiConfig | null
  unreadComm?: number
  voiceLive?: boolean
  onChangeBoardTheme: (next: BoardThemeId) => void
  onOpenComm?: () => void
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onExit: () => void
  onStartNewAi?: (cfg: LocalAiConfig) => void
}) {
  const isOnline = Boolean(initialOnlineGame)
  const [onlineGame, setOnlineGame] = useState<ChessGameRecord | null>(initialOnlineGame || null)

  const canRender3d = useMemo(() => supportsWebGL(), [])
  const [boardView, setBoardView] = useState<'3d' | '2d'>(() =>
    tier !== 'css' && canRender3d ? '3d' : '2d',
  )
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso')
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const [showThemePicker, setShowThemePicker] = useState(false)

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
  const [premoveQueue, setPremoveQueue] = useState<Array<{ from: Square; to: Square }>>([])
  const [dragState, setDragState] = useState<{
    from: Square
    piece: { type: string; color: 'w' | 'b' }
    startX: number
    startY: number
    x: number
    y: number
    active: boolean
  } | null>(null)
  const dragRef = useRef(dragState)
  dragRef.current = dragState
  const suppressClickSqRef = useRef<Square | null>(null)
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null)
  const [flipped, setFlipped] = useState(() => {
    if (initialOnlineGame) return initialOnlineGame.black_id === session.user.id
    return aiConfig?.playerColor === 'b'
  })
  const [busyMove, setBusyMove] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedState, setCopiedState] = useState<'code' | 'link' | 'pgn' | null>(null)
  const [qrUrl, setQrUrl] = useState<string | null>(null)

  // Random Match radar & non-disruptive Match Chat state
  const [rightRailTab, setRightRailTab] = useState<'moves' | 'chat'>('moves')
  const [mobileMatchChatOpen, setMobileMatchChatOpen] = useState(false)
  const [matchUnread, setMatchUnread] = useState(0)
  const [matchVoiceLive, setMatchVoiceLive] = useState(false)
  const [showWaitingInvite, setShowWaitingInvite] = useState(false)
  const [waitElapsedSec, setWaitElapsedSec] = useState(0)
  const [expandingSearch, setExpandingSearch] = useState(false)

  // Mobile-first Voice Command state (with accent, sensitivity & slow-speaker pace tuning)
  const speechSupported = useMemo(() => isSpeechRecognitionSupported(), [])
  const [voiceListening, setVoiceListening] = useState(false)
  const [wakeModeOn, setWakeModeOn] = useState(false)
  const [voiceAccent, setVoiceAccent] = useState<VoiceAccent>(
    () => (localStorage.getItem('trivia9ja.voiceAccent') as VoiceAccent) || 'en-NG',
  )
  const [voiceSensitivity, setVoiceSensitivity] = useState<VoiceSensitivity>(
    () => (localStorage.getItem('trivia9ja.voiceSensitivity') as VoiceSensitivity) || 'adaptive',
  )
  const [voicePace, setVoicePace] = useState<VoicePace>(
    () => (localStorage.getItem('trivia9ja.voicePace') as VoicePace) || 'standard',
  )
  const [voiceBanner, setVoiceBanner] = useState<{ text: string; tone: 'info' | 'ok' | 'warn' } | null>(null)

  const lastMoveCountRef = useRef<number>(initialOnlineGame?.moves?.length ?? 0)
  const optimisticInFlightRef = useRef<boolean>(false)
  const aiRewardSentRef = useRef(false)
  const moveListRef = useRef<HTMLDivElement>(null)
  const recognizerRef = useRef<{ start: () => void; stop: () => void } | null>(null)
  const bannerTimerRef = useRef<number | null>(null)
  const pressStartRef = useRef<number>(0)
  const releaseTailRef = useRef<number | null>(null)
  const silenceTimerRef = useRef<number | null>(null)
  const settleTimerRef = useRef<number | null>(null)
  const voiceHandledRef = useRef<boolean>(false)

  const currentFen = isOnline ? onlineGame?.fen || new Chess().fen() : localFen
  const moves = isOnline ? onlineGame?.moves || [] : localMoves
  const chess = useMemo(() => rebuildChess(moves, currentFen), [moves, currentFen])
  const turn = chess.turn()

  const playerColor: 'w' | 'b' | null = isOnline
    ? onlineGame?.white_id === session.user.id
      ? 'w'
      : onlineGame?.black_id === session.user.id
        ? 'b'
        : null
    : aiConfig?.playerColor ?? 'w'

  const isGameOver = isOnline
    ? onlineGame?.status === 'completed' || onlineGame?.status === 'abandoned'
    : Boolean(localOutcome)
  const isWaiting = isOnline && onlineGame?.status === 'waiting'
  const isMyTurn = !isGameOver && !isWaiting && playerColor === turn && !aiThinking
  const canPremove = !isGameOver && !isWaiting && playerColor !== null && !isMyTurn

  const resolvedBoard = useMemo(() => resolveBoardTheme(boardTheme, theme), [boardTheme, theme])

  const flashVoiceBanner = useCallback((text: string, tone: 'info' | 'ok' | 'warn' = 'info', ms = 2600) => {
    setVoiceBanner({ text, tone })
    if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current)
    bannerTimerRef.current = window.setTimeout(() => setVoiceBanner(null), ms)
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    return () => {
      if (bannerTimerRef.current !== null) window.clearTimeout(bannerTimerRef.current)
    }
  }, [])

  useEffect(() => {
    setBoardView(tier !== 'css' && canRender3d ? '3d' : '2d')
  }, [tier, canRender3d])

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

  const fetchOnlineGame = useCallback(async () => {
    if (!isOnline || !onlineGame?.id || optimisticInFlightRef.current) return
    try {
      const res = await api.chessGetGame(onlineGame.id)
      if (optimisticInFlightRef.current) return
      const fresh = res.game
      const prevLen = lastMoveCountRef.current
      const nextLen = fresh.moves?.length ?? 0
      if (nextLen > prevLen) {
        lastMoveCountRef.current = nextLen
        const latest = fresh.moves[nextLen - 1]
        const nextBoard = rebuildChess(fresh.moves, fresh.fen)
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
  }, [isOnline, onlineGame?.id, session.user.id, onSessionRefresh])

  // Fast 550ms active PvP poll + instant WebRTC DataChannel move ping!
  useEffect(() => {
    if (!isOnline || !onlineGame?.id || onlineGame.status === 'completed' || onlineGame.status === 'abandoned') return
    const pollMs = onlineGame.status === 'waiting' ? 1100 : 550
    const id = window.setInterval(() => void fetchOnlineGame(), pollMs)
    const unsub = subscribeP2pEvents(ev => {
      if (ev.type === 'chess_move_ping' && ev.gameId === onlineGame.id) {
        void fetchOnlineGame()
      }
    })
    return () => {
      window.clearInterval(id)
      unsub()
    }
  }, [isOnline, onlineGame?.id, onlineGame?.status, fetchOnlineGame])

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
            setLocalOutcome(resolveTimeoutOutcome(chess, 'w'))
            return 0
          }
          return prev - 100
        })
      } else {
        setLocalBlackMs(prev => {
          if (prev <= 100) {
            setLocalOutcome(resolveTimeoutOutcome(chess, 'b'))
            return 0
          }
          return prev - 100
        })
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [isOnline, aiConfig, turn, localOutcome, chess])

  // Natural human-paced AI move scheduling
  useEffect(() => {
    if (isOnline || !aiConfig || localOutcome) return
    if (turn === aiConfig.playerColor) return
    setAiThinking(true)
    const delay = computeHumanAiDelay(aiConfig.difficulty, localMoves.length)
    const t = window.setTimeout(() => {
      const move = chooseAiMove(localMoves, aiConfig.difficulty, localFen)
      if (!move) {
        const board = rebuildChess(localMoves, localFen)
        const outcome = detectGameOutcome(board, aiConfig.playerColor)
        if (outcome) setLocalOutcome(outcome)
        setAiThinking(false)
        return
      }
      const next = rebuildChess(localMoves, localFen)
      let applied = null
      try {
        applied = next.move(move)
      } catch {
        applied = null
      }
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
        const outcome = detectGameOutcome(next, applied.color)
        if (outcome) setLocalOutcome(outcome)
      }
      setAiThinking(false)
    }, delay)
    return () => window.clearTimeout(t)
  }, [isOnline, aiConfig, localFen, localMoves, turn, localOutcome])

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

  // Compute legal targets on our turn OR premove targets on opponent's turn
  const legalTargets = useMemo(() => {
    const map = new Map<Square, boolean>()
    if (!selectedSq) return map
    if (isMyTurn) {
      for (const m of chess.moves({ square: selectedSq, verbose: true })) {
        map.set(m.to as Square, Boolean(m.captured))
      }
    } else if (canPremove && playerColor) {
      for (const sq of getPremoveTargets(chess, selectedSq, playerColor)) {
        map.set(sq, Boolean(chess.get(sq)))
      }
    }
    return map
  }, [chess, selectedSq, isMyTurn, canPremove, playerColor])

  const queuePremove = useCallback((from: Square, to: Square) => {
    setPremoveQueue(prev => {
      const last = prev[prev.length - 1]
      if (last && last.from === from && last.to === to) return prev
      return [...prev, { from, to }].slice(-3)
    })
    setSelectedSq(null)
    sfx.click()
  }, [])

  const executeMove = useCallback(
    async (from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n', fromPremove = false) => {
      setSelectedSq(null)
      setPendingPromo(null)
      if (!fromPremove) setPremoveQueue([])
      setError(null)

      if (!isOnline) {
        const next = rebuildChess(localMoves, localFen)
        let applied = null
        try {
          applied = next.move(promotion ? { from, to, promotion } : { from, to })
        } catch {
          applied = null
        }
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
        const outcome = detectGameOutcome(next, applied.color)
        if (outcome) setLocalOutcome(outcome)
        return
      }

      if (!onlineGame || busyMove) return

      // Optimistic local validation & 0ms instant visual animation for snappy PvP!
      const prevSnapshot = onlineGame
      const localCheck = rebuildChess(onlineGame.moves || [], onlineGame.fen)
      let applied = null
      try {
        applied = localCheck.move(promotion ? { from, to, promotion } : { from, to })
      } catch {
        applied = null
      }
      if (!applied) return

      if (localCheck.isCheckmate()) sfx.victory()
      else if (localCheck.inCheck()) sfx.chessCheck()
      else if (applied.captured) sfx.chessCapture()
      else sfx.chessMove()

      const optimisticMoves: ChessMoveRecord[] = [
        ...(onlineGame.moves || []),
        {
          san: applied.san,
          from: applied.from,
          to: applied.to,
          color: applied.color,
          piece: applied.piece,
          captured: applied.captured || null,
        },
      ]

      lastMoveCountRef.current = optimisticMoves.length
      optimisticInFlightRef.current = true
      setBusyMove(true)
      setOnlineGame(prev =>
        prev
          ? {
              ...prev,
              fen: localCheck.fen(),
              pgn: localCheck.pgn(),
              moves: optimisticMoves,
              last_move_at: new Date().toISOString(),
            }
          : prev,
      )

      try {
        const res = await api.chessMove(
          onlineGame.id,
          promotion ? { from, to, promotion } : { from, to },
        )
        lastMoveCountRef.current = res.game.moves?.length ?? optimisticMoves.length
        setOnlineGame(res.game)
        setDisplayWhiteMs(res.game.live_white_time_ms)
        setDisplayBlackMs(res.game.live_black_time_ms)
        getActiveVoiceSession()?.sendP2pEvent({ type: 'chess_move_ping', gameId: onlineGame.id })
        if (res.game.status === 'completed') onSessionRefresh()
      } catch (err) {
        // Roll back cleanly only if server rejected the move
        lastMoveCountRef.current = prevSnapshot.moves?.length ?? 0
        setOnlineGame(prevSnapshot)
        setError(err instanceof Error ? err.message : 'Move could not be played.')
      } finally {
        optimisticInFlightRef.current = false
        setBusyMove(false)
      }
    },
    [aiConfig, busyMove, isOnline, localFen, localMoves, onSessionRefresh, onlineGame],
  )

  // Auto-fire queued premove the exact millisecond our turn arrives (Chess.com semantics)!
  useEffect(() => {
    if (!isMyTurn || premoveQueue.length === 0 || busyMove) return
    const [nextPm, ...rest] = premoveQueue

    const legalFrom = chess.moves({ square: nextPm.from, verbose: true })
    const match = legalFrom.find(m => m.to === nextPm.to)
    if (!match) {
      // Opponent's move invalidated the queued premove — clear entire queue cleanly
      setPremoveQueue([])
      return
    }

    setPremoveQueue(rest)
    const promo = match.promotion ? 'q' : undefined
    void executeMove(nextPm.from, nextPm.to, promo, true)
  }, [isMyTurn, premoveQueue, busyMove, chess, executeMove])

  // Clear premove queue on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedSq(null)
        setPremoveQueue([])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const resolveCastlePremoveTarget = useCallback(
    (fromSq: Square, toSq: Square): Square | null => {
      if (!playerColor) return null
      const sel = chess.get(fromSq)
      const target = chess.get(toSq)
      if (!sel || sel.type !== 'k' || sel.color !== playerColor) return null
      if (!target || target.type !== 'r' || target.color !== playerColor) return null
      if (playerColor === 'w' && fromSq === 'e1') {
        return toSq === 'h1' ? 'g1' : toSq === 'a1' ? 'c1' : null
      }
      if (playerColor === 'b' && fromSq === 'e8') {
        return toSq === 'h8' ? 'g8' : toSq === 'a8' ? 'c8' : null
      }
      return null
    },
    [chess, playerColor],
  )

  const handleSquareClick = useCallback(
    (sq: Square) => {
      if (suppressClickSqRef.current === sq) {
        suppressClickSqRef.current = null
        return
      }
      if (isGameOver || isWaiting) return
      const piece = chess.get(sq)

      // Premove queueing while waiting for opponent OR AI — intentionally BEFORE busyMove guard
      if (canPremove && playerColor) {
        // Allow castling premove by clicking your own Rook while King is selected
        if (selectedSq) {
          const castleTarget = resolveCastlePremoveTarget(selectedSq, sq)
          if (castleTarget) {
            queuePremove(selectedSq, castleTarget)
            return
          }
        }
        // Clicking your own piece switches selection (like Chess.com) instead of premoving onto it
        if (piece && piece.color === playerColor) {
          setSelectedSq(sq === selectedSq ? null : sq)
          return
        }
        if (selectedSq && legalTargets.has(sq)) {
          queuePremove(selectedSq, sq)
          return
        }
        // Clicking an empty non-target square clears selection AND cancels queued premoves
        setSelectedSq(null)
        setPremoveQueue([])
        return
      }

      if (!isMyTurn || busyMove) return

      // Intuitive castling by clicking your own Rook while your King is selected
      if (selectedSq) {
        const castleTarget = resolveCastlingRookClick(chess, selectedSq, sq)
        if (castleTarget) {
          void executeMove(selectedSq, castleTarget)
          return
        }
      }

      if (selectedSq && legalTargets.has(sq)) {
        if (isPromotionMove(chess, selectedSq, sq)) {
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
    },
    [
      busyMove,
      canPremove,
      chess,
      executeMove,
      isGameOver,
      isMyTurn,
      isWaiting,
      legalTargets,
      playerColor,
      queuePremove,
      resolveCastlePremoveTarget,
      selectedSq,
    ],
  )

  // Smooth 2D pointer drag-and-drop (desktop mouse + mobile touch) for moves AND premoves
  const startBoardDrag = useCallback(
    (e: React.PointerEvent, sq: Square) => {
      if (isGameOver || isWaiting || !playerColor) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const piece = chess.get(sq)
      if (!piece || piece.color !== playerColor) return
      setDragState({
        from: sq,
        piece: { type: piece.type, color: piece.color },
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        active: false,
      })
    },
    [chess, isGameOver, isWaiting, playerColor],
  )

  useEffect(() => {
    if (!dragState) return

    const onMove = (e: PointerEvent) => {
      const cur = dragRef.current
      if (!cur) return
      const dist = Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY)
      const nowActive = cur.active || dist >= 6
      if (nowActive && !cur.active) {
        setSelectedSq(cur.from)
      }
      setDragState({ ...cur, x: e.clientX, y: e.clientY, active: nowActive })
    }

    const onUp = (e: PointerEvent) => {
      const cur = dragRef.current
      setDragState(null)
      if (!cur || !cur.active || !playerColor) return
      suppressClickSqRef.current = cur.from

      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const sqEl = hit?.closest('[data-square]') as HTMLElement | null
      const dropSq = sqEl?.getAttribute('data-square') as Square | null
      if (!dropSq || dropSq === cur.from) return

      if (canPremove) {
        const castleTarget = resolveCastlePremoveTarget(cur.from, dropSq)
        if (castleTarget) {
          queuePremove(cur.from, castleTarget)
          return
        }
        const targets = getPremoveTargets(chess, cur.from, playerColor)
        if (targets.has(dropSq)) {
          queuePremove(cur.from, dropSq)
        }
      } else if (isMyTurn && !busyMove) {
        const castleTarget = resolveCastlingRookClick(chess, cur.from, dropSq)
        if (castleTarget) {
          void executeMove(cur.from, castleTarget)
          return
        }
        const legal = chess.moves({ square: cur.from, verbose: true }).some(m => m.to === dropSq)
        if (legal) {
          if (isPromotionMove(chess, cur.from, dropSq)) {
            setPendingPromo({ from: cur.from, to: dropSq })
          } else {
            void executeMove(cur.from, dropSq)
          }
        }
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [
    Boolean(dragState),
    busyMove,
    canPremove,
    chess,
    executeMove,
    isMyTurn,
    playerColor,
    queuePremove,
    resolveCastlePremoveTarget,
  ])

  // Live elapsed timer for Random Match radar waiting card
  useEffect(() => {
    if (!isWaiting) {
      setWaitElapsedSec(0)
      setShowWaitingInvite(false)
      return
    }
    const started = Date.now()
    const id = window.setInterval(() => {
      setWaitElapsedSec(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(id)
  }, [isWaiting, onlineGame?.id])

  const clearVoiceTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    if (releaseTailRef.current !== null) {
      window.clearTimeout(releaseTailRef.current)
      releaseTailRef.current = null
    }
  }, [])

  // Process spoken chess alternatives (supports slow speech, pauses, stutters, self-corrections & cancel!)
  const handleSpokenAlternatives = useCallback(
    (alternatives: string[], isFinal: boolean, requireWakeWord: boolean) => {
      if (voiceHandledRef.current && !requireWakeWord) return
      const primary = alternatives[0] || ''

      if (!isMyTurn) {
        if (!requireWakeWord && isFinal) {
          flashVoiceBanner('Wait for your turn to issue a voice move.', 'warn')
        }
        return
      }

      const parsed = parseVoiceChessAlternatives(chess, alternatives, {
        requireWakeWord,
        sensitivity: voiceSensitivity,
      })

      // Immediate voice cancel ("cancel", "never mind", "stop move")
      if (parsed.kind === 'cancel') {
        clearVoiceTimers()
        voiceHandledRef.current = true
        setSelectedSq(null)
        flashVoiceBanner('🎙 Cancelled', 'info', 1800)
        if (!requireWakeWord) recognizerRef.current?.stop()
        return
      }

      // Reset patient silence timer whenever new speech arrives
      if (!requireWakeWord) {
        const patienceMs = voicePace === 'patient' ? 3500 : 1800
        if (silenceTimerRef.current !== null) window.clearTimeout(silenceTimerRef.current)
        silenceTimerRef.current = window.setTimeout(() => {
          recognizerRef.current?.stop()
        }, patienceMs)
      }

      // Any partial update cancels a pending settle countdown so self-corrections ("no wait f3") work cleanly
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current)
        settleTimerRef.current = null
      }

      if (parsed.kind === 'move') {
        if (requireWakeWord) {
          if (!isFinal) return
          voiceHandledRef.current = true
          flashVoiceBanner(
            `🎙 "${parsed.spoken}" → ${parsed.move.san}${parsed.fuzzy ? ' (matched)' : ''}`,
            'ok',
            2400,
          )
          void executeMove(parsed.from, parsed.to, parsed.promotion)
          return
        }

        // Highlight destination preview and give a crisp 550ms settle beat so user can say "wait" / "cancel"
        setSelectedSq(parsed.from)
        flashVoiceBanner(`🎙 ${parsed.move.san} · Playing…`, 'ok', 1800)
        settleTimerRef.current = window.setTimeout(() => {
          settleTimerRef.current = null
          if (voiceHandledRef.current) return
          voiceHandledRef.current = true
          clearVoiceTimers()
          flashVoiceBanner(
            `🎙 "${parsed.spoken}" → ${parsed.move.san}${parsed.fuzzy ? ' (matched)' : ''}`,
            'ok',
            2200,
          )
          void executeMove(parsed.from, parsed.to, parsed.promotion)
          recognizerRef.current?.stop()
        }, 550)
        return
      }

      // Stage-1 partial preview: as soon as "Queen…" or "e2…" is heard, highlight it on the board & wait patiently!
      if (!requireWakeWord) {
        const preview = extractVoicePreview(chess, primary)
        if (preview) {
          if (preview.highlightSq) setSelectedSq(preview.highlightSq)
          flashVoiceBanner(`🎙 ${preview.label}`, 'info', voicePace === 'patient' ? 4200 : 2800)
          return
        }
        flashVoiceBanner(`🎙 "${primary}…"`, 'info', 2500)
      }

      if (isFinal && !requireWakeWord && parsed.kind === 'ambiguous') {
        flashVoiceBanner(parsed.message, 'warn', 3600)
      }
    },
    [chess, clearVoiceTimers, executeMove, flashVoiceBanner, isMyTurn, voicePace, voiceSensitivity],
  )

  // Patient rolling voice command listener:
  // Uses continuous + stitchRolling so pauses ("Queen..." [pause] "...to f3") never chop the command!
  const startHoldVoiceCommand = () => {
    if (!speechSupported) {
      flashVoiceBanner('Voice commands need Chrome, Edge, or Safari.', 'warn')
      return
    }
    if (!isMyTurn) {
      flashVoiceBanner('Tap or hold 🎙 Move when it is your turn.', 'warn')
      return
    }
    clearVoiceTimers()
    if (voiceListening) {
      recognizerRef.current?.stop()
      return
    }

    pressStartRef.current = Date.now()
    voiceHandledRef.current = false

    getActiveVoiceSession()?.pauseMicForVoiceCommand(true)
    setVoiceListening(true)
    const patienceMs = voicePace === 'patient' ? 3500 : 1800
    flashVoiceBanner(
      voicePace === 'patient'
        ? '🎙 Patient mode — take your time (e.g. "queen… to f3")'
        : '🎙 Speak move (e.g. "queen to f3", "e2 to e4", "castle")',
      'info',
      patienceMs + 2500,
    )

    const rec = createSpeechRecognizer({
      continuous: true,
      stitchRolling: true,
      lang: voiceAccent,
      onResult: (alts, isFinal) => handleSpokenAlternatives(alts, isFinal, false),
      onEnd: () => {
        clearVoiceTimers()
        setVoiceListening(false)
        recognizerRef.current = null
        getActiveVoiceSession()?.pauseMicForVoiceCommand(false)
      },
      onError: msg => {
        clearVoiceTimers()
        flashVoiceBanner(msg, 'warn', 3200)
        setVoiceListening(false)
        recognizerRef.current = null
        getActiveVoiceSession()?.pauseMicForVoiceCommand(false)
      },
    })
    recognizerRef.current = rec
    rec?.start()
    // Safety auto-stop if nothing at all is heard
    silenceTimerRef.current = window.setTimeout(() => {
      recognizerRef.current?.stop()
    }, voicePace === 'patient' ? 6500 : 4200)
  }

  const stopHoldVoiceCommand = () => {
    if (!recognizerRef.current || wakeModeOn) return
    const heldMs = Date.now() - pressStartRef.current
    // Quick tap (<350ms) stays open patiently until speaker finishes & silence window expires
    if (heldMs < 350) return
    // Hold-release waits trailing grace window so final syllable isn't clipped
    if (releaseTailRef.current !== null) window.clearTimeout(releaseTailRef.current)
    releaseTailRef.current = window.setTimeout(() => {
      recognizerRef.current?.stop()
      releaseTailRef.current = null
    }, 650)
  }

  // Optional Hands-Free Wake-Word mode ("Move queen to f3") — strictly ignores banter without wake word!
  useEffect(() => {
    if (!wakeModeOn || !speechSupported || isGameOver || isWaiting) return
    let active = true
    const launch = () => {
      if (!active) return
      const rec = createSpeechRecognizer({
        continuous: true,
        lang: voiceAccent,
        onResult: (alts, isFinal) => {
          if (isFinal) handleSpokenAlternatives(alts, true, true)
        },
        onEnd: () => {
          if (active) window.setTimeout(launch, 400)
        },
        onError: msg => {
          flashVoiceBanner(msg, 'warn', 3200)
          setWakeModeOn(false)
        },
      })
      recognizerRef.current = rec
      rec?.start()
    }
    launch()
    return () => {
      active = false
      recognizerRef.current?.stop()
      recognizerRef.current = null
    }
  }, [wakeModeOn, speechSupported, voiceAccent, isGameOver, isWaiting, handleSpokenAlternatives, flashVoiceBanner])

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
    const text = `♟️ ${outcomeText} on TRIVIA 9JA Chess.\n\nPlay live:`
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

  const captured = useMemo(() => computeCaptured(moves, chess), [moves, chess])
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
      avatar: isHuman ? session.profile.avatar_url : 'bust:obsidian',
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
    const isPrivate = onlineGame.mode === 'private'
    const mins = Math.floor(waitElapsedSec / 60)
    const secs = String(waitElapsedSec % 60).padStart(2, '0')

    const handleMatchAnySpeed = async () => {
      if (expandingSearch) return
      setExpandingSearch(true)
      try {
        const res = await api.chessQuickMatch(onlineGame.time_control, true)
        setOnlineGame(res.game)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not expand search.')
      } finally {
        setExpandingSearch(false)
      }
    }

    if (!isPrivate) {
      return (
        <div className="panel result-card matchmaking-radar-card">
          <div className="radar-pulse-wrap" aria-hidden="true">
            <span className="radar-ring r1" />
            <span className="radar-ring r2" />
            <span className="radar-core" />
          </div>
          <span className="eyebrow brass">RANDOM MATCH</span>
          <h2 className="h2-section" style={{ marginTop: 8 }}>
            Finding opponent…
          </h2>
          <p className="muted" style={{ marginTop: 6, fontSize: 13.5 }}>
            {onlineGame.time_control} · Elapsed <strong style={{ fontFamily: 'var(--font-mono)' }}>{mins}:{secs}</strong>
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={expandingSearch}
              onClick={() => void handleMatchAnySpeed()}
            >
              {expandingSearch ? 'Searching…' : 'Match Any Speed'}
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelWaiting}>
              <XCircle size={15} /> Cancel Search
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 14, fontSize: 12 }}
            onClick={() => setShowWaitingInvite(v => !v)}
          >
            {showWaitingInvite ? 'Hide optional invite code' : 'Or invite a friend with a code'}
          </button>

          {showWaitingInvite && onlineGame.invite_code && (
            <div className="invite-box" style={{ marginTop: 10 }}>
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
        </div>
      )
    }

    return (
      <div className="panel result-card">
        <span className="eyebrow brass">PLAY A FRIEND</span>
        <h2 className="h2-section" style={{ marginTop: 8 }}>
          Waiting for friend…
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          Time control: <strong>{onlineGame.time_control}</strong>. Share the link or QR code below—the
          match starts automatically when they join.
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
            <XCircle size={15} /> Cancel Invite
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

  const is3dActive = boardView === '3d' && canRender3d
  const effective3dTier: RenderTier = tier === 'css' ? preferred3dTier() : tier
  const cycleCameraPreset = () => {
    setCameraPreset(prev => (prev === 'iso' ? 'cinematic' : prev === 'cinematic' ? 'top' : 'iso'))
  }
  const cameraLabel = cameraPreset === 'iso' ? 'ISO' : cameraPreset === 'cinematic' ? 'LOW' : 'TOP'

  const board2dStyle = {
    '--sq-light': resolvedBoard.sqLight,
    '--sq-dark': resolvedBoard.sqDark,
    '--sq-light-coord': resolvedBoard.sqLightCoord,
    '--sq-dark-coord': resolvedBoard.sqDarkCoord,
  } as React.CSSProperties

  return (
    <div
      className="chess-immersive-stage"
      onContextMenu={e => {
        if (premoveQueue.length > 0) {
          e.preventDefault()
          setPremoveQueue([])
        }
      }}
    >
      {/* FULL-VIEWPORT 3D BOARD (or Centered 2D Tactical Board) */}
      {is3dActive ? (
        <ErrorBoundary3D
          fallback={
            <div className="chess-2d-center">
              <div className="panel result-card">
                <p className="muted" style={{ marginBottom: 12 }}>3D canvas unavailable on this device.</p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setBoardView('2d')}>
                  Switch to 2D Board
                </button>
              </div>
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="chess-2d-center">
                <span className="muted" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  Initializing 3D Board…
                </span>
              </div>
            }
          >
            <PlayableChess3D
              fen={currentFen}
              theme={theme}
              boardTheme={boardTheme}
              tier={effective3dTier}
              flipped={flipped}
              cameraPreset={cameraPreset}
              selectedSq={selectedSq}
              legalTargets={legalTargets}
              isPremoveMode={canPremove}
              premoves={premoveQueue}
              lastMove={lastMove}
              inCheckSq={inCheckKingSq}
              onSquareClick={handleSquareClick}
            />
          </Suspense>
        </ErrorBoundary3D>
      ) : (
        <div className="chess-2d-center">
          <div
            className={`chess-board-wrap chess-2d-sized ${canPremove ? 'premove-mode' : ''}`}
            style={board2dStyle}
          >
            <div className="chess-board-grid" role="grid" aria-label="2D Tactical Chessboard">
              {displayRanks.map((rank, rIdx) =>
                displayFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}` as Square
                  const isDarkSq = (FILES.indexOf(file) + Number(rank)) % 2 === 1
                  const piece = chess.get(sq)
                  const isSelected = selectedSq === sq
                  const isDraggingFrom = Boolean(dragState?.active && dragState.from === sq)
                  const isPremoveSq = premoveQueue.some(pm => pm.from === sq || pm.to === sq)
                  const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq)
                  const isCheckSq = inCheckKingSq === sq
                  const isLegal = legalTargets.has(sq)
                  const isCaptureTarget = legalTargets.get(sq) === true

                  return (
                    <button
                      key={sq}
                      type="button"
                      data-square={sq}
                      className={`chess-square ${isDarkSq ? 'dark' : ''} ${isLast ? 'last-move' : ''} ${
                        isPremoveSq ? 'premove-sq' : ''
                      } ${isSelected ? 'selected' : ''} ${isCheckSq ? 'in-check' : ''}`}
                      onPointerDown={e => startBoardDrag(e, sq)}
                      onClick={() => handleSquareClick(sq)}
                      aria-label={`Square ${sq}`}
                    >
                      {fIdx === 0 && <span className="coord-rank">{rank}</span>}
                      {rIdx === 7 && <span className="coord-file">{file}</span>}
                      {piece && (
                        <span
                          className={`chess-piece-slot ${isDraggingFrom ? 'is-dragging' : ''}`}
                          aria-hidden="true"
                        >
                          <ChessPieceSvg type={piece.type} color={piece.color} />
                        </span>
                      )}
                      {isLegal && !isCaptureTarget && <span className="legal-dot" />}
                      {isLegal && isCaptureTarget && <span className="legal-capture-ring" />}
                    </button>
                  )
                }),
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating dragged piece ghost for 2D desktop & touch drag-and-drop */}
      {dragState?.active && (
        <div
          className="chess-drag-ghost"
          style={{ left: dragState.x, top: dragState.y }}
          aria-hidden="true"
        >
          <ChessPieceSvg
            type={dragState.piece.type as 'p' | 'r' | 'n' | 'b' | 'q' | 'k'}
            color={dragState.piece.color}
          />
        </div>
      )}

      {/* Voice Command Live Transcript / Premove Status Floating Banner */}
      {(voiceBanner || premoveQueue.length > 0) && (
        <div className="chess-status-toast-wrap">
          {voiceBanner && (
            <div className={`chess-toast tone-${voiceBanner.tone}`}>{voiceBanner.text}</div>
          )}
          {premoveQueue.length > 0 && (
            <button
              type="button"
              className="chess-toast tone-premove"
              onClick={() => setPremoveQueue([])}
            >
              Premove {premoveQueue[0].from}→{premoveQueue[0].to}
              {premoveQueue.length > 1 ? ` (+${premoveQueue.length - 1})` : ''} · Tap or right-click to cancel
            </button>
          )}
        </div>
      )}

      {/* FLOATING HUD: Top-Left Back + Opponent Clock */}
      <div className="hud-top-left">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button type="button" className="hud-pill-btn" onClick={onExit} aria-label="Back to Lobby">
            <ArrowLeft size={15} />
            <span className="hud-label-sm">Lobby</span>
          </button>

          {isOnline && onlineGame ? (
            <button
              type="button"
              className={`hud-pill-btn ${matchVoiceLive ? 'hud-voice-active' : ''}`}
              onClick={() => {
                if (window.innerWidth <= 980) {
                  setMobileMatchChatOpen(v => !v)
                } else {
                  setRightRailTab(t => (t === 'chat' ? 'moves' : 'chat'))
                }
              }}
              aria-label="Toggle opponent chat and voice"
              title="Opponent Chat & Voice"
            >
              {matchVoiceLive ? <AudioLines size={14} /> : <Headset size={14} />}
              <span className="hud-label-sm">Chat</span>
              {matchUnread > 0 && <span className="badge-dot">{matchUnread}</span>}
            </button>
          ) : (
            onOpenComm && (
              <button
                type="button"
                className={`hud-pill-btn ${voiceLive ? 'hud-voice-active' : ''}`}
                onClick={onOpenComm}
                aria-label="Open lounge voice and text chat"
                title="Lounge Voice & Text"
              >
                {voiceLive ? <AudioLines size={14} /> : <Headset size={14} />}
                <span className="hud-label-sm">Lounge</span>
                {unreadComm > 0 && <span className="badge-dot">{unreadComm}</span>}
              </button>
            )
          )}
        </div>

        <div className={`hud-player-card ${!isGameOver && turn === topColor ? 'active-turn' : ''}`}>
          <div className="avatar-circle">{renderAvatar(topPlayer.avatar)}</div>
          <div className="hud-player-info">
            <strong>
              {topPlayer.name} {aiThinking && topColor !== playerColor ? '· thinking…' : ''}
            </strong>
            <small>
              {topPlayer.sub}
              {topPlayer.cap.length > 0 && ` · ${topPlayer.cap.map(p => PIECE_GLYPH[p] || '').join('')}`}
              {topPlayer.adv > 0 ? ` +${topPlayer.adv}` : ''}
            </small>
          </div>
          {topPlayer.showClock && (
            <span
              className={`hud-clock ${
                !isGameOver && turn === topColor
                  ? topPlayer.ms < 15_000
                    ? 'low'
                    : 'running'
                  : ''
              }`}
            >
              {formatClock(topPlayer.ms)}
            </span>
          )}
        </div>
      </div>

      {/* FLOATING HUD: Bottom-Left Your Clock + Mobile-First Thumb Voice Move Button + Moves Drawer */}
      <div className="hud-bottom-left">
        <div className={`hud-player-card ${!isGameOver && turn === bottomColor ? 'active-turn' : ''}`}>
          <div className="avatar-circle">{renderAvatar(bottomPlayer.avatar)}</div>
          <div className="hud-player-info">
            <strong>{bottomPlayer.name}</strong>
            <small>
              {bottomPlayer.sub}
              {bottomPlayer.cap.length > 0 && ` · ${bottomPlayer.cap.map(p => PIECE_GLYPH[p] || '').join('')}`}
              {bottomPlayer.adv > 0 ? ` +${bottomPlayer.adv}` : ''}
            </small>
          </div>
          {bottomPlayer.showClock && (
            <span
              className={`hud-clock ${
                !isGameOver && turn === bottomColor
                  ? bottomPlayer.ms < 15_000
                    ? 'low'
                    : 'running'
                  : ''
              }`}
            >
              {formatClock(bottomPlayer.ms)}
            </span>
          )}
        </div>

        {speechSupported && !isGameOver && (
          <button
            type="button"
            className={`hud-pill-btn voice-cmd-thumb ${voiceListening ? 'listening' : ''}`}
            onPointerDown={e => {
              e.preventDefault()
              startHoldVoiceCommand()
            }}
            onPointerUp={() => stopHoldVoiceCommand()}
            onPointerCancel={() => stopHoldVoiceCommand()}
            title="Hold or tap to speak a chess move (e.g. 'e2 to e4', 'knight f3')"
            aria-label="Hold to speak chess move"
          >
            <Mic size={15} />
            <span>{voiceListening ? 'Listening…' : 'Move'}</span>
          </button>
        )}

        <button
          type="button"
          className="hud-pill-btn mobile-moves-trigger"
          onClick={() => setMobileSheetOpen(o => !o)}
          aria-label="Open move log and match actions"
        >
          <List size={15} /> {moves.length}
        </button>
      </div>

      {/* FLOATING HUD: Top-Right 3D/2D Toggle, Camera Angle, Board Design Picker & Flip */}
      <div className="hud-top-right">
        {canRender3d && (
          <div className="view-mode-switch" role="group" aria-label="Board view mode">
            <button
              type="button"
              className={`view-mode-btn ${is3dActive ? 'active' : ''}`}
              onClick={() => setBoardView('3d')}
            >
              3D
            </button>
            <button
              type="button"
              className={`view-mode-btn ${!is3dActive ? 'active' : ''}`}
              onClick={() => setBoardView('2d')}
            >
              <Grid2x2 size={12} /> 2D
            </button>
          </div>
        )}

        {is3dActive && (
          <button
            type="button"
            className="hud-pill-btn"
            onClick={cycleCameraPreset}
            title="Cycle 3D camera angle (ISO / LOW / TOP)"
            aria-label={`Camera angle: ${cameraLabel}`}
          >
            <Camera size={13} />
            <span>{cameraLabel}</span>
          </button>
        )}

        <button
          type="button"
          className="hud-pill-btn"
          onClick={() => setShowThemePicker(v => !v)}
          title="Customize your personal board design"
          aria-label="Board design"
        >
          <Palette size={14} />
        </button>

        <button type="button" className="hud-pill-btn" onClick={() => setFlipped(f => !f)} title="Flip Board">
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Personal Board Design Popover (only changes YOUR view!) */}
      {showThemePicker && (
        <div className="board-theme-popover">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="eyebrow">YOUR BOARD STYLE</span>
            <button type="button" className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setShowThemePicker(false)}>
              <X size={13} />
            </button>
          </div>
          <div className="board-swatch-grid">
            {BOARD_THEMES.map(bt => (
              <button
                key={bt.id}
                type="button"
                className={`board-swatch-btn ${boardTheme === bt.id ? 'active' : ''}`}
                onClick={() => {
                  onChangeBoardTheme(bt.id)
                  setShowThemePicker(false)
                }}
              >
                <span className="board-swatch-preview" aria-hidden="true">
                  <i style={{ background: bt.swatchLight }} />
                  <i style={{ background: bt.swatchDark }} />
                  <i style={{ background: bt.swatchDark }} />
                  <i style={{ background: bt.swatchLight }} />
                </span>
                <span>{bt.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FLOATING HUD: Right Move Tape & Actions (slide-up drawer on mobile <= 980px) */}
      <aside className={`hud-right-rail ${mobileSheetOpen || isGameOver ? 'mobile-open' : ''}`}>
        <div className="mobile-sheet-header">
          <span className="eyebrow">{isGameOver ? 'MATCH RESULT' : `MOVES (${moves.length})`}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMobileSheetOpen(false)}
            aria-label="Close match panel"
          >
            <X size={15} />
          </button>
        </div>

        {isGameOver ? (
          <div className="hud-glass-card" style={{ borderColor: 'var(--brass)' }}>
            <span className="eyebrow brass">{(finalReason || 'finished').toUpperCase()}</span>
            <h3 className="h3-card" style={{ marginTop: 4 }}>
              {finalWinner === 'draw'
                ? 'Draw.'
                : finalWinner === playerColor
                  ? 'You won!'
                  : finalWinner === 'w'
                    ? 'White wins.'
                    : 'Black wins.'}
            </h3>
            {isOnline && myEloDelta !== 0 && (
              <p className="muted" style={{ margin: '6px 0 0', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                ELO:{' '}
                <strong style={{ color: myEloDelta > 0 ? 'var(--emerald-hi)' : 'var(--danger)' }}>
                  {myEloDelta > 0 ? `+${myEloDelta}` : myEloDelta}
                </strong>
              </p>
            )}
            {aiRewardNote && (
              <p style={{ margin: '4px 0 0', color: 'var(--brass-hi)', fontWeight: 700, fontSize: 12 }}>
                {aiRewardNote}
              </p>
            )}
            <div style={{ display: 'grid', gap: 7, marginTop: 14 }}>
              <button type="button" className="btn btn-primary btn-sm btn-block" onClick={shareOnX}>
                <Share2 size={14} /> Share on X
              </button>
              {!isOnline && aiConfig && onStartNewAi ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-block"
                  onClick={() => onStartNewAi({ ...aiConfig })}
                >
                  <RotateCcw size={14} /> Rematch
                </button>
              ) : (
                <button type="button" className="btn btn-secondary btn-sm btn-block" onClick={onExit}>
                  New Match
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="hud-glass-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="eyebrow">{isMyTurn ? 'YOUR MOVE' : 'OPPONENT TURN'}</span>
              <span className="pillar-tag brass" style={{ fontSize: 10 }}>
                {isOnline ? onlineGame?.time_control : AI_LEVELS[aiConfig!.difficulty].label}
              </span>
            </div>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
              {chess.inCheck()
                ? `${turn === 'w' ? 'White' : 'Black'} in check!`
                : isMyTurn
                  ? 'Tap a piece or hold 🎙 Move.'
                  : 'Tap a piece to queue a premove.'}
            </p>
            {speechSupported && (
              <div className="voice-tuning-box">
                <label className="wake-toggle-row" style={{ marginTop: 8 }}>
                  <input
                    type="checkbox"
                    checked={wakeModeOn}
                    onChange={e => setWakeModeOn(e.target.checked)}
                  />
                  <span>Hands-free wake word (&ldquo;Move …&rdquo;)</span>
                </label>
                <div className="voice-tuning-grid">
                  <select
                    aria-label="Voice accent model"
                    className="voice-mini-select"
                    value={voiceAccent}
                    onChange={e => {
                      const next = e.target.value as VoiceAccent
                      setVoiceAccent(next)
                      localStorage.setItem('trivia9ja.voiceAccent', next)
                    }}
                  >
                    <option value="en-NG">Accent: Nigeria</option>
                    <option value="en-GB">Accent: UK</option>
                    <option value="en-US">Accent: US</option>
                    <option value="auto">Accent: Auto</option>
                  </select>
                  <select
                    aria-label="Voice command sensitivity"
                    className="voice-mini-select"
                    value={voiceSensitivity}
                    onChange={e => {
                      const next = e.target.value as VoiceSensitivity
                      setVoiceSensitivity(next)
                      localStorage.setItem('trivia9ja.voiceSensitivity', next)
                    }}
                  >
                    <option value="adaptive">Smart Adaptive</option>
                    <option value="strict">Strict Exact</option>
                  </select>
                </div>
                <select
                  aria-label="Voice speech pace"
                  className="voice-mini-select"
                  value={voicePace}
                  onChange={e => {
                    const next = e.target.value as VoicePace
                    setVoicePace(next)
                    localStorage.setItem('trivia9ja.voicePace', next)
                  }}
                >
                  <option value="standard">Pace: Standard (1.8s pause)</option>
                  <option value="patient">Pace: Patient (3.5s · stutter-safe)</option>
                </select>
              </div>
            )}
            {isOnline && onlineGame?.draw_offer_by && onlineGame.draw_offer_by !== session.user.id && (
              <div className="alert alert-info" style={{ marginTop: 10, padding: 10 }}>
                <strong style={{ fontSize: 12 }}>Draw offered</strong>
                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleOnlineAction('accept_draw')}>
                    Accept
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleOnlineAction('decline_draw')}>
                    No
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isOnline && onlineGame && (
          <div className="rail-seg-tabs" role="tablist" aria-label="Match panel">
            <button
              type="button"
              role="tab"
              aria-selected={rightRailTab === 'moves'}
              className={`rail-seg-tab ${rightRailTab === 'moves' ? 'active' : ''}`}
              onClick={() => setRightRailTab('moves')}
            >
              Moves ({moves.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightRailTab === 'chat'}
              className={`rail-seg-tab ${rightRailTab === 'chat' ? 'active' : ''}`}
              onClick={() => setRightRailTab('chat')}
            >
              Opponent Chat
              {matchVoiceLive && <span className="rail-voice-pip" aria-hidden="true" />}
              {matchUnread > 0 && rightRailTab !== 'chat' && (
                <span className="rail-unread-pill">{matchUnread}</span>
              )}
            </button>
          </div>
        )}

        {isOnline && onlineGame && rightRailTab === 'chat' ? (
          <div className="hud-glass-card" style={{ padding: 10 }}>
            <MatchCommPanel
              roomId={`chess:${onlineGame.id}`}
              opponentName={
                (onlineGame.white_id === session.user.id
                  ? onlineGame.black_name
                  : onlineGame.white_name) || 'Opponent'
              }
              session={session}
              onUnreadChange={setMatchUnread}
              onVoiceStateChange={setMatchVoiceLive}
            />
          </div>
        ) : (
          <div className="hud-glass-card">
            <div className="section-header" style={{ marginBottom: 8 }}>
              <span className="eyebrow">MOVES ({moves.length})</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ height: 26, padding: '0 8px', fontSize: 11 }}
                disabled={moves.length === 0}
                onClick={() => copyHelper('pgn', chess.pgn() || moves.map(m => m.san).join(' '))}
              >
                {copiedState === 'pgn' ? <Check size={12} /> : <Copy size={12} />}
                {copiedState === 'pgn' ? 'Copied' : 'PGN'}
              </button>
            </div>
            <div className="hud-move-tape" ref={moveListRef}>
              {movePairs.length === 0 ? (
                <div className="muted" style={{ textAlign: 'center', paddingTop: 54, fontSize: 12 }}>
                  White to move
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
        )}

        {error && <div className="alert alert-error" style={{ margin: 0 }}>{error}</div>}

        {!isGameOver && (
          <div style={{ display: 'flex', gap: 7 }}>
            {isOnline ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  disabled={onlineGame?.draw_offer_by === session.user.id}
                  onClick={() => void handleOnlineAction('offer_draw')}
                >
                  <Handshake size={14} /> Draw
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => void handleOnlineAction('resign')}
                >
                  <Flag size={14} /> Resign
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
                <Flag size={14} /> Resign
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Non-disruptive mobile bottom Opponent Chat & Voice dock (NO dark backdrop over the board!) */}
      {isOnline && onlineGame && mobileMatchChatOpen && (
        <div className="match-chat-dock" role="region" aria-label="Opponent chat and voice">
          <MatchCommPanel
            roomId={`chess:${onlineGame.id}`}
            opponentName={
              (onlineGame.white_id === session.user.id
                ? onlineGame.black_name
                : onlineGame.white_name) || 'Opponent'
            }
            session={session}
            onCloseMobile={() => setMobileMatchChatOpen(false)}
            onUnreadChange={setMatchUnread}
            onVoiceStateChange={setMatchVoiceLive}
          />
        </div>
      )}

      {pendingPromo && playerColor && (
        <div
          className="promo-overlay"
          style={{ position: 'fixed' }}
          onMouseDown={e => e.target === e.currentTarget && setPendingPromo(null)}
        >
          <div className="promo-picker">
            <strong>Promote pawn</strong>
            <div className="promo-buttons">
              {(['q', 'r', 'b', 'n'] as const).map(p => (
                <button
                  key={p}
                  type="button"
                  className="promo-btn"
                  aria-label={`Promote to ${p === 'q' ? 'Queen' : p === 'r' ? 'Rook' : p === 'b' ? 'Bishop' : 'Knight'}`}
                  onClick={() => void executeMove(pendingPromo.from, pendingPromo.to, p)}
                >
                  <ChessPieceSvg type={p} color={playerColor} />
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 10 }}
              onClick={() => setPendingPromo(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
