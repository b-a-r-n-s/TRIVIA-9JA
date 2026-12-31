import { Chess, type Move } from 'chess.js'
import { rebuildChess, type MinimalMoveRecord } from './chessRules'

export type AiDifficulty = 'rookie' | 'club' | 'tactician' | 'master'

export const AI_LEVELS: Record<
  AiDifficulty,
  { label: string; elo: number; tagline: string; depth: number; quiesce: number; randomness: number; reward: number }
> = {
  rookie: {
    label: 'Rookie',
    elo: 800,
    tagline: 'Casual play with occasional oversights',
    depth: 1,
    quiesce: 0,
    randomness: 140,
    reward: 10,
  },
  club: {
    label: 'Club',
    elo: 1200,
    tagline: 'Solid fundamentals and clean tactics',
    depth: 2,
    quiesce: 2,
    randomness: 40,
    reward: 15,
  },
  tactician: {
    label: 'Tactician',
    elo: 1600,
    tagline: 'Sharp positional awareness & forks',
    depth: 3,
    quiesce: 3,
    randomness: 10,
    reward: 25,
  },
  master: {
    label: 'Master',
    elo: 2000,
    tagline: 'Deep calculation and ruthless endgames',
    depth: 3,
    quiesce: 4,
    randomness: 0,
    reward: 40,
  },
}

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
}

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PST: Record<string, number[][]> = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 27, 27, 10, 5, 5],
    [0, 0, 0, 24, 24, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 8, 12, 12, 8, 0, -10],
    [-10, 6, 6, 12, 12, 6, 6, -10],
    [-10, 0, 12, 12, 12, 12, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 6, 6, 0, 0, 0],
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
  k_end: [
    [-50, -30, -20, -15, -15, -20, -30, -50],
    [-30, -10, 0, 5, 5, 0, -10, -30],
    [-20, 0, 15, 20, 20, 15, 0, -20],
    [-15, 5, 20, 28, 28, 20, 5, -15],
    [-15, 5, 20, 28, 28, 20, 5, -15],
    [-20, 0, 15, 20, 20, 15, 0, -20],
    [-30, -10, 0, 5, 5, 0, -10, -30],
    [-50, -30, -20, -15, -15, -20, -30, -50],
  ],
}

function evaluateBoard(chess: Chess, depth = 0): number {
  if (chess.isCheckmate()) {
    // Prefer faster checkmates by rewarding remaining search depth
    return chess.turn() === 'w' ? -(99999 + depth * 100) : 99999 + depth * 100
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    return 0
  }

  const board = chess.board()
  let nonKingPieces = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (p && p.type !== 'k' && p.type !== 'p') nonKingPieces += 1
    }
  }
  const isEndgame = nonKingPieces <= 4

  let score = 0
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece) continue
      const base = PIECE_VALUES[piece.type] ?? 0
      const table = piece.type === 'k' && isEndgame ? PST.k_end : PST[piece.type]
      const positional = table ? (piece.color === 'w' ? table[r][c] : table[7 - r][c]) : 0
      score += piece.color === 'w' ? base + positional : -(base + positional)
    }
  }
  return score
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const scoreA =
      (a.captured ? (PIECE_VALUES[a.captured] ?? 0) * 10 - (PIECE_VALUES[a.piece] ?? 0) : 0) +
      (a.promotion ? 850 : 0) +
      (a.san.includes('#') ? 5000 : a.san.includes('+') ? 45 : 0)
    const scoreB =
      (b.captured ? (PIECE_VALUES[b.captured] ?? 0) * 10 - (PIECE_VALUES[b.piece] ?? 0) : 0) +
      (b.promotion ? 850 : 0) +
      (b.san.includes('#') ? 5000 : b.san.includes('+') ? 45 : 0)
    return scoreB - scoreA
  })
}

function quiesce(
  chess: Chess,
  qDepth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
): number {
  const standPat = evaluateBoard(chess, 0)
  if (qDepth <= 0 || chess.isGameOver()) return standPat

  if (maximizing) {
    if (standPat >= beta) return beta
    if (standPat > alpha) alpha = standPat
    const tactical = orderMoves(
      chess.moves({ verbose: true }).filter(m => Boolean(m.captured || m.promotion)),
    )
    for (const m of tactical) {
      chess.move(m)
      const val = quiesce(chess, qDepth - 1, alpha, beta, false)
      chess.undo()
      if (val >= beta) return beta
      if (val > alpha) alpha = val
    }
    return alpha
  } else {
    if (standPat <= alpha) return alpha
    if (standPat < beta) beta = standPat
    const tactical = orderMoves(
      chess.moves({ verbose: true }).filter(m => Boolean(m.captured || m.promotion)),
    )
    for (const m of tactical) {
      chess.move(m)
      const val = quiesce(chess, qDepth - 1, alpha, beta, true)
      chess.undo()
      if (val <= alpha) return alpha
      if (val < beta) beta = val
    }
    return beta
  }
}

function minimax(
  chess: Chess,
  depth: number,
  qDepth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
): number {
  if (chess.isGameOver()) {
    return evaluateBoard(chess, depth)
  }
  if (depth === 0) {
    return qDepth > 0 ? quiesce(chess, qDepth, alpha, beta, maximizing) : evaluateBoard(chess, 0)
  }

  const moves = orderMoves(chess.moves({ verbose: true }))
  if (maximizing) {
    let maxEval = -Infinity
    for (const m of moves) {
      chess.move(m)
      const val = minimax(chess, depth - 1, qDepth, alpha, beta, false)
      chess.undo()
      if (val > maxEval) maxEval = val
      if (val > alpha) alpha = val
      if (beta <= alpha) break
    }
    return maxEval
  } else {
    let minEval = Infinity
    for (const m of moves) {
      chess.move(m)
      const val = minimax(chess, depth - 1, qDepth, alpha, beta, true)
      chess.undo()
      if (val < minEval) minEval = val
      if (val < beta) beta = val
      if (beta <= alpha) break
    }
    return minEval
  }
}

export function chooseAiMove(
  fenOrMoves: string | MinimalMoveRecord[],
  difficulty: AiDifficulty,
  fallbackFen?: string,
): Move | null {
  const chess = Array.isArray(fenOrMoves)
    ? rebuildChess(fenOrMoves, fallbackFen)
    : new Chess(fenOrMoves)
  const moves = orderMoves(chess.moves({ verbose: true }))
  if (moves.length === 0) return null

  const cfg = AI_LEVELS[difficulty]
  const maximizing = chess.turn() === 'w'

  const pieceCount = chess.board().flat().filter(Boolean).length
  const searchDepth = difficulty === 'master' && pieceCount <= 12 ? 4 : cfg.depth

  let bestMove = moves[0]
  let bestVal = maximizing ? -Infinity : Infinity

  for (const move of moves) {
    chess.move(move)
    let val = minimax(chess, searchDepth - 1, cfg.quiesce, -Infinity, Infinity, !maximizing)
    chess.undo()

    if (cfg.randomness > 0) {
      val += (Math.random() - 0.5) * cfg.randomness
    }

    if (maximizing ? val > bestVal : val < bestVal) {
      bestVal = val
      bestMove = move
    }
  }

  return bestMove
}
