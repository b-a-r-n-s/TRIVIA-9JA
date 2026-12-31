import { Chess, type Square } from 'chess.js'

export type MinimalMoveRecord = {
  san?: string
  from: string
  to: string
  promotion?: string | null
}

export type ChessOutcome = {
  winner: 'w' | 'b' | 'draw'
  reason: string
}

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
}

/**
 * Rebuilds a full chess.js instance by replaying the entire move history from the
 * starting position so stateful FIDE rules (threefold/fivefold repetition, 50/75-move rule,
 * and complete PGN export) are 100% accurate.
 */
export function rebuildChess(moves: MinimalMoveRecord[], fallbackFen?: string): Chess {
  const chess = new Chess()
  if (!moves || moves.length === 0) {
    if (fallbackFen) {
      try {
        chess.load(fallbackFen)
      } catch {}
    }
    return chess
  }

  for (const m of moves) {
    let applied = null
    if (m.san) {
      try {
        applied = chess.move(m.san)
      } catch {
        applied = null
      }
    }
    if (!applied && m.from && m.to) {
      try {
        applied = chess.move({
          from: m.from,
          to: m.to,
          ...(m.promotion ? { promotion: m.promotion } : {}),
        })
      } catch {
        applied = null
      }
    }
    if (!applied) {
      // Fallback to FEN if history could not be replayed cleanly
      const recovered = new Chess()
      if (fallbackFen) {
        try {
          recovered.load(fallbackFen)
        } catch {}
      }
      return recovered
    }
  }

  return chess
}

/**
 * Checks whether `color` has sufficient mating material under FIDE Article 6.9
 * (used when the opponent flags on time: if `color` cannot possibly checkmate,
 * timeout results in a DRAW instead of a win).
 */
export function hasSufficientMatingMaterial(chess: Chess, color: 'w' | 'b'): boolean {
  const board = chess.board()
  let knights = 0
  let lightBishops = 0
  let darkBishops = 0

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c]
      if (!piece || piece.color !== color) continue
      if (piece.type === 'p' || piece.type === 'r' || piece.type === 'q') {
        return true
      }
      if (piece.type === 'n') knights += 1
      if (piece.type === 'b') {
        if ((r + c) % 2 === 0) lightBishops += 1
        else darkBishops += 1
      }
    }
  }

  const totalBishops = lightBishops + darkBishops
  // Bishop + Knight can force checkmate
  if (totalBishops >= 1 && knights >= 1) return true
  // Two bishops on opposite-colored squares can force checkmate
  if (lightBishops >= 1 && darkBishops >= 1) return true
  // Two knights: FIDE allows mate in helpmate positions (not dead position)
  if (knights >= 2) return true

  return false
}

/**
 * Evaluates a timeout under FIDE Article 6.9:
 * If the non-flagging player lacks mating material, the game is a draw.
 */
export function resolveTimeoutOutcome(chess: Chess, flaggedColor: 'w' | 'b'): ChessOutcome {
  const opponent: 'w' | 'b' = flaggedColor === 'w' ? 'b' : 'w'
  if (!hasSufficientMatingMaterial(chess, opponent)) {
    return { winner: 'draw', reason: 'timeout vs insufficient material' }
  }
  return { winner: opponent, reason: 'timeout' }
}

/**
 * Detects every FIDE terminal board state accurately (requires a Chess instance
 * with full history via rebuildChess).
 */
export function detectGameOutcome(chess: Chess, lastMover: 'w' | 'b'): ChessOutcome | null {
  if (chess.isCheckmate()) {
    return { winner: lastMover, reason: 'checkmate' }
  }
  if (chess.isStalemate()) {
    return { winner: 'draw', reason: 'stalemate' }
  }
  if (chess.isInsufficientMaterial()) {
    return { winner: 'draw', reason: 'insufficient material' }
  }
  if (chess.isThreefoldRepetition()) {
    return { winner: 'draw', reason: 'threefold repetition' }
  }
  if (typeof chess.isDrawByFiftyMoves === 'function' && chess.isDrawByFiftyMoves()) {
    return { winner: 'draw', reason: 'fifty-move rule' }
  }
  if (chess.isDraw()) {
    return { winner: 'draw', reason: 'draw' }
  }
  return null
}

/**
 * Returns true if moving from `from` to `to` is a legal pawn promotion move.
 */
export function isPromotionMove(chess: Chess, from: Square, to: Square): boolean {
  const moves = chess.moves({ square: from, verbose: true })
  return moves.some(m => m.to === to && Boolean(m.promotion))
}

/**
 * Resolves clicking a player's own Rook while their King is selected into the
 * legal castling destination square (e.g., King on e1 + clicking h1 -> g1).
 */
export function resolveCastlingRookClick(chess: Chess, selectedSq: Square, clickedSq: Square): Square | null {
  const king = chess.get(selectedSq)
  const target = chess.get(clickedSq)
  if (!king || king.type !== 'k' || !target || target.type !== 'r' || king.color !== target.color) {
    return null
  }
  const legalMoves = chess.moves({ square: selectedSq, verbose: true })
  const isKingsideRook = clickedSq[0] > selectedSq[0]
  const castleMove = legalMoves.find(m =>
    isKingsideRook ? m.flags.includes('k') : m.flags.includes('q'),
  )
  return castleMove ? (castleMove.to as Square) : null
}

/**
 * Computes actual board material balance (White minus Black) so pawn promotions
 * immediately update material advantage accurately.
 */
export function computeMaterialBalance(chess: Chess): number {
  let balance = 0
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.type === 'k') continue
      const v = PIECE_VALUES[p.type] ?? 0
      balance += p.color === 'w' ? v : -v
    }
  }
  return balance
}
