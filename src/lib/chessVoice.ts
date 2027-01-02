import type { Chess, Move, Square } from 'chess.js'

export type VoiceParseResult =
  | { kind: 'move'; move: Move; from: Square; to: Square; promotion?: 'q' | 'r' | 'b' | 'n'; spoken: string }
  | { kind: 'ambiguous'; candidates: Move[]; message: string; spoken: string }
  | { kind: 'ignored'; reason: string; spoken: string }
  | { kind: 'nomatch'; message: string; spoken: string }

const PIECE_ALIASES: Record<string, 'p' | 'n' | 'b' | 'r' | 'q' | 'k'> = {
  pawn: 'p',
  porn: 'p',
  pond: 'p',
  knight: 'n',
  night: 'n',
  nite: 'n',
  horse: 'n',
  bishop: 'b',
  rook: 'r',
  rock: 'r',
  look: 'r',
  brook: 'r',
  castle: 'r',
  queen: 'q',
  clean: 'q',
  king: 'k',
}

const FILE_ALIASES: Record<string, string> = {
  a: 'a', alpha: 'a', aye: 'a', eh: 'a', hey: 'a',
  b: 'b', bravo: 'b', bee: 'b', be: 'b',
  c: 'c', charlie: 'c', see: 'c', sea: 'c',
  d: 'd', delta: 'd', dee: 'd', the: 'd',
  e: 'e', echo: 'e',
  f: 'f', foxtrot: 'f', eff: 'f', if: 'f',
  g: 'g', golf: 'g', gee: 'g', ji: 'g',
  h: 'h', hotel: 'h', aitch: 'h', age: 'h', edge: 'h',
}

const RANK_ALIASES: Record<string, string> = {
  '1': '1', one: '1', won: '1',
  '2': '2', two: '2', too: '2',
  '3': '3', three: '3', tree: '3', free: '3',
  '4': '4', four: '4', for: '4', fore: '4',
  '5': '5', five: '5',
  '6': '6', six: '6', sex: '6',
  '7': '7', seven: '7',
  '8': '8', eight: '8', ate: '8',
}

/**
 * Normalizes common speech-to-text phonetic collisions for chess notation
 * ("before" -> "b4", "see four" -> "c4", "82" -> "a2", "night f3" -> "knight f3").
 */
function normalizeChessSpeech(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/['",.!?-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  // Common whole-word phonetic squishes
  const replacements: Array<[RegExp, string]> = [
    [/\bbefore\b/g, 'b4'],
    [/\bsee\s*([1-8])\b/g, 'c$1'],
    [/\bsea\s*([1-8])\b/g, 'c$1'],
    [/\bbee\s*([1-8])\b/g, 'b$1'],
    [/\bdee\s*([1-8])\b/g, 'd$1'],
    [/\beff\s*([1-8])\b/g, 'f$1'],
    [/\bgee\s*([1-8])\b/g, 'g$1'],
    [/\bage\s*([1-8])\b/g, 'h$1'],
    [/\b8([1-8])\b/g, 'a$1'],
    [/\b([a-h])\s+to\b(?=\s|$)/g, '$12'],
    [/\b([a-h])\s+for\b/g, '$14'],
    [/\b([a-h])\s+ate\b/g, '$18'],
    [/\b([a-h])\s+won\b/g, '$11'],
    [/\b([a-h])\s+tree\b/g, '$13'],
    [/\b([a-h])\s+([1-8])\b/g, '$1$2'],
    [/\bking\s*side\b/g, 'kingside'],
    [/\bqueen\s*side\b/g, 'queenside'],
    [/\bcancel\s+(kingside|queenside|short|long)\b/g, 'castle $1'],
  ]

  for (const [re, rep] of replacements) {
    s = s.replace(re, rep)
  }

  // Convert adjacent file-word + rank-word pairs into squares (e.g., "bravo four" -> "b4")
  const tokens = s.split(' ').filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i]
    const next = tokens[i + 1]
    if (/^[a-h][1-8]$/.test(cur)) {
      out.push(cur)
      continue
    }
    const f = FILE_ALIASES[cur]
    const r = next ? RANK_ALIASES[next] : undefined
    // Avoid turning "the 2" or "be 4" unless unambiguous; allow single letters + NATO + "see/bee/dee/eff/gee"
    if (f && r && cur !== 'the' && cur !== 'if' && cur !== 'hey') {
      out.push(`${f}${r}`)
      i += 1
      continue
    }
    out.push(cur)
  }

  return out.join(' ')
}

/**
 * Parses a spoken chess command strictly against the current legal moves in `chess`.
 * - If `requireWakeWord` is true (hands-free mode during open voice chat),
 *   ignores any casual speech that does not begin with "move", "play", "chess", or "castle".
 * - Never executes ambiguous or illegal moves.
 */
export function parseVoiceChessCommand(
  chess: Chess,
  rawTranscript: string,
  options: { requireWakeWord?: boolean } = {},
): VoiceParseResult {
  const spoken = rawTranscript.trim()
  if (!spoken) return { kind: 'ignored', reason: 'empty', spoken }

  let norm = normalizeChessSpeech(spoken)

  if (options.requireWakeWord) {
    const wakeMatch = norm.match(/^(?:move|play|chess|command)\s+(.+)$/)
    const isDirectCastle = /^(?:castle|short castle|long castle|kingside castle|queenside castle)/.test(norm)
    if (!wakeMatch && !isDirectCastle) {
      return { kind: 'ignored', reason: 'no wake word', spoken }
    }
    if (wakeMatch) norm = wakeMatch[1].trim()
  } else {
    norm = norm.replace(/^(?:move|play|chess|command)\s+/, '').trim()
  }

  const legalMoves = chess.moves({ verbose: true })
  if (legalMoves.length === 0) {
    return { kind: 'nomatch', message: 'No legal moves available.', spoken }
  }

  // 1. Castling commands
  if (/\b(castle|castling|o o|zero zero)\b/.test(norm)) {
    const wantsQueenSide = /\b(queenside|long|big|left|o o o|zero zero zero)\b/.test(norm)
    const wantsKingSide = /\b(kingside|short|small|right)\b/.test(norm)
    const flag = wantsQueenSide ? 'q' : wantsKingSide ? 'k' : null
    const castleCandidates = legalMoves.filter(m =>
      flag ? m.flags.includes(flag) : m.flags.includes('k') || m.flags.includes('q'),
    )
    if (castleCandidates.length === 1) {
      const m = castleCandidates[0]
      return { kind: 'move', move: m, from: m.from as Square, to: m.to as Square, spoken }
    }
    if (castleCandidates.length > 1) {
      return {
        kind: 'ambiguous',
        candidates: castleCandidates,
        message: 'Say "castle kingside" or "castle queenside".',
        spoken,
      }
    }
    return { kind: 'nomatch', message: 'Castling is not legal right now.', spoken }
  }

  // Extract promotion intent (e.g., "promote to knight", "e8 queen")
  let promoPiece: 'q' | 'r' | 'b' | 'n' | undefined
  const promoMatch = norm.match(/\b(?:promote(?:\s+to)?|to|as|=)\s+(queen|rook|bishop|knight|night)\b/)
  if (promoMatch) {
    const mapped = PIECE_ALIASES[promoMatch[1]]
    if (mapped && mapped !== 'p' && mapped !== 'k') promoPiece = mapped
  } else {
    const tailWords = norm.split(' ')
    const lastWord = tailWords[tailWords.length - 1]
    if (tailWords.length >= 2 && ['queen', 'rook', 'bishop', 'knight', 'night'].includes(lastWord)) {
      const mapped = PIECE_ALIASES[lastWord]
      if (mapped && mapped !== 'p' && mapped !== 'k') promoPiece = mapped
    }
  }

  // Extract all square coordinates mentioned (e.g. ["e2", "e4"])
  const squares = Array.from(norm.matchAll(/\b([a-h][1-8])\b/g)).map(m => m[1] as Square)

  // 2. Explicit coordinate-to-coordinate ("e2 to e4" / "g1 f3")
  if (squares.length >= 2) {
    const fromSq = squares[0]
    const toSq = squares[1]
    const matches = legalMoves.filter(m => m.from === fromSq && m.to === toSq)
    if (matches.length > 0) {
      const chosen = promoPiece
        ? matches.find(m => m.promotion === promoPiece) ?? matches[0]
        : matches.find(m => m.promotion === 'q') ?? matches[0]
      return {
        kind: 'move',
        move: chosen,
        from: chosen.from as Square,
        to: chosen.to as Square,
        promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        spoken,
      }
    }
    return { kind: 'nomatch', message: `${fromSq} to ${toSq} is not a legal move.`, spoken }
  }

  // 3. Piece + destination square ("knight f3", "bishop takes c6", "e4")
  if (squares.length === 1) {
    const targetSq = squares[0]
    const words = norm.split(' ')
    let requestedPiece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' | null = null
    for (const w of words) {
      if (w === targetSq) break
      if (PIECE_ALIASES[w]) {
        requestedPiece = PIECE_ALIASES[w]
        break
      }
    }

    // Disambiguation file hint (e.g. "b knight to d2" or "c takes d5")
    let disambigFile: string | null = null
    for (const w of words) {
      if (w === targetSq) break
      if (/^[a-h]$/.test(w)) {
        disambigFile = w
        break
      }
    }

    let candidates = legalMoves.filter(m => m.to === targetSq)
    if (requestedPiece) {
      candidates = candidates.filter(m => m.piece === requestedPiece)
    } else if (candidates.some(m => m.piece === 'p') && !words.some(w => w === 'takes' && disambigFile === null)) {
      // Bare square like "e4" prefers pawn move (standard algebraic convention)
      const pawnOnly = candidates.filter(m => m.piece === 'p')
      if (pawnOnly.length > 0) candidates = pawnOnly
    }

    if (disambigFile) {
      const byFile = candidates.filter(m => m.from[0] === disambigFile)
      if (byFile.length > 0) candidates = byFile
    }

    // Deduplicate promotion variants for the same from->to move
    const byFromTo = new Map<string, Move[]>()
    for (const m of candidates) {
      const key = `${m.from}-${m.to}`
      const arr = byFromTo.get(key) ?? []
      arr.push(m)
      byFromTo.set(key, arr)
    }

    if (byFromTo.size === 1) {
      const group = Array.from(byFromTo.values())[0]
      const chosen = promoPiece
        ? group.find(m => m.promotion === promoPiece) ?? group[0]
        : group.find(m => m.promotion === 'q') ?? group[0]
      return {
        kind: 'move',
        move: chosen,
        from: chosen.from as Square,
        to: chosen.to as Square,
        promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        spoken,
      }
    }

    if (byFromTo.size > 1) {
      const uniqueMoves = Array.from(byFromTo.values()).map(g => g[0])
      const hints = uniqueMoves.map(m => `${m.from} ${m.to}`).join(' or ')
      return {
        kind: 'ambiguous',
        candidates: uniqueMoves,
        message: `Multiple pieces can reach ${targetSq}. Say ${hints}.`,
        spoken,
      }
    }

    return { kind: 'nomatch', message: `No legal move to ${targetSq}.`, spoken }
  }

  return { kind: 'nomatch', message: `Didn't catch a legal move from "${spoken}".`, spoken }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as any
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)
}

export function createSpeechRecognizer(options: {
  continuous: boolean
  onResult: (transcript: string, isFinal: boolean) => void
  onEnd: () => void
  onError: (message: string) => void
}): { start: () => void; stop: () => void } | null {
  if (typeof window === 'undefined') return null
  const w = window as any
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) return null

  const rec = new Ctor()
  rec.lang = 'en-US'
  rec.continuous = options.continuous
  rec.interimResults = true
  rec.maxAlternatives = 3

  rec.onresult = (event: any) => {
    const idx = event.resultIndex ?? event.results.length - 1
    const res = event.results[idx]
    if (!res) return
    const transcript = String(res[0]?.transcript || '').trim()
    if (transcript) {
      options.onResult(transcript, Boolean(res.isFinal))
    }
  }

  rec.onerror = (event: any) => {
    const code = String(event?.error || '')
    if (code === 'no-speech' || code === 'aborted') return
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      options.onError('Microphone permission denied. Allow mic access in browser settings.')
    } else {
      options.onError(`Voice listener paused (${code || 'audio busy'}).`)
    }
  }

  rec.onend = () => {
    options.onEnd()
  }

  return {
    start: () => {
      try {
        rec.start()
      } catch {}
    },
    stop: () => {
      try {
        rec.stop()
      } catch {}
    },
  }
}
