import type { Chess, Move, Square } from 'chess.js'

export type VoiceAccent = 'en-NG' | 'en-GB' | 'en-US' | 'auto'
export type VoiceSensitivity = 'adaptive' | 'strict'

export type VoiceParseResult =
  | {
      kind: 'move'
      move: Move
      from: Square
      to: Square
      promotion?: 'q' | 'r' | 'b' | 'n'
      spoken: string
      fuzzy?: boolean
    }
  | { kind: 'ambiguous'; candidates: Move[]; message: string; spoken: string }
  | { kind: 'ignored'; reason: string; spoken: string }
  | { kind: 'nomatch'; message: string; spoken: string }

const PIECE_ALIASES: Record<string, 'p' | 'n' | 'b' | 'r' | 'q' | 'k'> = {
  pawn: 'p',
  pawns: 'p',
  porn: 'p',
  pond: 'p',
  born: 'p',
  phone: 'p',
  pan: 'p',
  knight: 'n',
  knights: 'n',
  night: 'n',
  nite: 'n',
  nice: 'n',
  knife: 'n',
  light: 'n',
  horse: 'n',
  horsie: 'n',
  bishop: 'b',
  bishops: 'b',
  bshop: 'b',
  rook: 'r',
  rooks: 'r',
  rock: 'r',
  look: 'r',
  book: 'r',
  brook: 'r',
  route: 'r',
  tower: 'r',
  queen: 'q',
  queens: 'q',
  green: 'q',
  clean: 'q',
  keen: 'q',
  quinn: 'q',
  kween: 'q',
  screen: 'q',
  king: 'k',
  kings: 'k',
  thing: 'k',
  ring: 'k',
}

const PIECE_LABEL: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
}

// Broad phonetic mapping for files a-h across Nigerian, British, and US English accents
const FILE_ALIASES: Record<string, string> = {
  a: 'a', alpha: 'a', aye: 'a', eh: 'a', hey: 'a', hay: 'a',
  b: 'b', bravo: 'b', bee: 'b', be: 'b', bi: 'b',
  c: 'c', charlie: 'c', see: 'c', sea: 'c', si: 'c', she: 'c',
  d: 'd', delta: 'd', dee: 'd', di: 'd', the: 'd',
  e: 'e', echo: 'e', he: 'e', eat: 'e',
  f: 'f', foxtrot: 'f', eff: 'f', ef: 'f', if: 'f', of: 'f', off: 'f', have: 'f', half: 'f', ev: 'f',
  g: 'g', golf: 'g', gee: 'g', ji: 'g', je: 'g', j: 'g',
  h: 'h', hotel: 'h', aitch: 'h', age: 'h', edge: 'h', itch: 'h', each: 'h',
}

// Non-chess letters that mobile mics frequently substitute for chess files
const CONFUSED_FILE_MAP: Record<string, string[]> = {
  a: ['e', 'h'],
  b: ['d', 'e', 'g'],
  c: ['e', 'g', 'd'],
  d: ['b', 'e', 'g'],
  e: ['a', 'b', 'c', 'd', 'f', 'g'],
  f: ['e', 'a', 'h'],
  g: ['d', 'b', 'c', 'e'],
  h: ['a', 'f'],
  // Non-chess letters frequently heard instead of chess files
  s: ['f', 'c'],
  v: ['b', 'd', 'f', 'e'],
  p: ['b', 'd', 'e'],
  t: ['d', 'b', 'c', 'e'],
  z: ['c', 'd', 'g'],
  j: ['g', 'a'],
  x: ['f', 'h'],
  m: ['f', 'e'],
  n: ['f', 'e'],
}

const RANK_ALIASES: Record<string, string> = {
  '1': '1', one: '1', won: '1', want: '1',
  '2': '2', two: '2', too: '2', true: '2',
  '3': '3', three: '3', tree: '3', free: '3',
  '4': '4', four: '4', for: '4', fore: '4', fall: '4', floor: '4',
  '5': '5', five: '5', fine: '5', high: '5',
  '6': '6', six: '6', sex: '6', sticks: '6',
  '7': '7', seven: '7', heaven: '7',
  '8': '8', eight: '8', ate: '8', hate: '8',
}

const FILLER_WORDS = new Set(['please', 'my', 'the', 'go', 'goes', 'put', 'send', 'into', 'onto', 'on', 'at', 'square', 'now'])

/**
 * Normalizes Nigerian, British, and US English voice-to-text collisions for chess notation:
 * - "queen to every" / "queen to f free" / "queen to have 3" / "queen to s3" -> "queen to f3" / "queen to s3"
 * - "before" -> "b4", "see four" -> "c4", "82" -> "a2", "night f3" -> "knight f3"
 */
export function normalizeChessSpeech(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/['",.!?-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  // Whole-phrase acoustic squishes common on phone mics
  const phraseReplacements: Array<[RegExp, string]> = [
    [/\bto\s+every\b/g, 'to f3'],
    [/\bevery\b/g, 'f3'],
    [/\bfree\b/g, '3'],
    [/\btree\b/g, '3'],
    [/\bbefore\b/g, 'b4'],
    [/\bbe\s+shop\b/g, 'bishop'],
    [/\bking\s*side\b/g, 'kingside'],
    [/\bqueen\s*side\b/g, 'queenside'],
    [/\bshort\s+side\b/g, 'kingside'],
    [/\blong\s+side\b/g, 'queenside'],
    [/\bcancel\s+(kingside|queenside|short|long)\b/g, 'castle $1'],
    [/\bcostume\s+(kingside|queenside|short|long)\b/g, 'castle $1'],
    // Split stuck-together combos like "82" -> "a2"
    [/\b8([1-8])\b/g, 'a$1'],
    // Handle "e to" at end of phrase -> "e2" (but NOT "queen to f3" where "to" precedes a square!)
    [/\b([a-h])\s+to(?=\s*$)/g, '$12'],
    [/\b([a-hsvptzjx])\s+([1-8])\b/g, '$1$2'],
  ]

  // Convert word-numbers directly after a single letter (including confused letters s/v/p/t/z/j/x)
  s = s.replace(
    /\b([a-hsvptzjx])\s+(one|won|two|too|three|four|for|fore|five|six|sex|seven|eight|ate)\b/g,
    (_: string, l: string, num: string) => `${l}${RANK_ALIASES[num] || num}`,
  )

  for (const [re, rep] of phraseReplacements) {
    s = s.replace(re, rep)
  }

  // Merge adjacent file-alias + rank-alias pairs (e.g. "have 3" -> "f3", "see four" -> "c4", "of three" -> "f3")
  const tokens = s.split(' ').filter(Boolean)
  const out: string[] = []

  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i]
    const next = tokens[i + 1]

    if (/^[a-hsvptzjx][1-8]$/.test(cur)) {
      out.push(cur)
      continue
    }

    const f = FILE_ALIASES[cur]
    const r = next ? RANK_ALIASES[next] : undefined
    if (f && r) {
      // Allow "of 3", "have 3", "if 3", "the 4", "hey 4", "see 3", "be 4" when immediately followed by a rank 1-8!
      out.push(`${f}${r}`)
      i += 1
      continue
    }

    // Handle "f to" inside a 2-square coordinate only if next is "to" and NOT followed by another square
    if (f && next === 'to' && (!tokens[i + 2] || !/^[a-h]/.test(tokens[i + 2]))) {
      out.push(`${f}2`)
      i += 1
      continue
    }

    out.push(cur)
  }

  return out.join(' ')
}

function pickPromotion(group: Move[], promoPiece?: 'q' | 'r' | 'b' | 'n'): Move {
  if (promoPiece) return group.find(m => m.promotion === promoPiece) ?? group[0]
  return group.find(m => m.promotion === 'q') ?? group[0]
}

function groupByFromTo(moves: Move[]): Map<string, Move[]> {
  const byFromTo = new Map<string, Move[]>()
  for (const m of moves) {
    const key = `${m.from}-${m.to}`
    const arr = byFromTo.get(key) ?? []
    arr.push(m)
    byFromTo.set(key, arr)
  }
  return byFromTo
}

function extractPromo(norm: string): 'q' | 'r' | 'b' | 'n' | undefined {
  const promoMatch = norm.match(/\b(?:promote(?:\s+to)?|as|=)\s+(queen|rook|bishop|knight|night|green|clean)\b/)
  if (promoMatch) {
    const mapped = PIECE_ALIASES[promoMatch[1]]
    if (mapped && mapped !== 'p' && mapped !== 'k') return mapped
  }
  const words = norm.split(' ')
  const last = words[words.length - 1]
  if (words.length >= 2 && ['queen', 'rook', 'bishop', 'knight', 'night'].includes(last)) {
    const mapped = PIECE_ALIASES[last]
    if (mapped && mapped !== 'p' && mapped !== 'k') return mapped
  }
  return undefined
}

/**
 * Parses a single spoken transcript against `chess` legal moves.
 */
export function parseVoiceChessCommand(
  chess: Chess,
  rawTranscript: string,
  options: { requireWakeWord?: boolean; sensitivity?: VoiceSensitivity } = {},
): VoiceParseResult {
  const spoken = rawTranscript.trim()
  if (!spoken) return { kind: 'ignored', reason: 'empty', spoken }

  const sensitivity: VoiceSensitivity = options.sensitivity ?? 'adaptive'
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
  if (/\b(castle|castling|o o|zero zero|kingside|queenside)\b/.test(norm)) {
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
    if (/\b(castle|castling)\b/.test(norm)) {
      return { kind: 'nomatch', message: `Heard "${spoken}" — castling isn't legal right now.`, spoken }
    }
  }

  const promoPiece = extractPromo(norm)
  const rawTokens = norm.split(' ').filter(w => w && !FILLER_WORDS.has(w))

  // Extract valid chess squares AND acoustically confused pseudo-squares (like "s3", "v4", "j3")
  const validSquares = Array.from(norm.matchAll(/\b([a-h][1-8])\b/g)).map(m => m[1] as Square)
  const anyPseudoSquares = Array.from(norm.matchAll(/\b([a-hsvptzjx][1-8])\b/g)).map(m => m[1])

  // 2. Explicit coordinate-to-coordinate ("e2 to e4" / "d1 f3")
  if (validSquares.length >= 2) {
    const fromSq = validSquares[0]
    const toSq = validSquares[1]
    const matches = legalMoves.filter(m => m.from === fromSq && m.to === toSq)
    if (matches.length > 0) {
      const chosen = pickPromotion(matches, promoPiece)
      return {
        kind: 'move',
        move: chosen,
        from: chosen.from as Square,
        to: chosen.to as Square,
        promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        spoken,
      }
    }
    return { kind: 'nomatch', message: `Heard "${spoken}" — ${fromSq}→${toSq} is not legal.`, spoken }
  }

  // Detect requested moving piece (before square or capture keyword)
  let requestedPiece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' | null = null
  let capturedPiece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' | null = null
  let sawCaptureWord = false

  for (const w of rawTokens) {
    if (w === 'takes' || w === 'take' || w === 'captures' || w === 'capture' || w === 'kills' || w === 'eats' || w === 'x') {
      sawCaptureWord = true
      continue
    }
    if (/^[a-hsvptzjx][1-8]$/.test(w)) break
    const p = PIECE_ALIASES[w]
    if (p) {
      if (!sawCaptureWord && !requestedPiece) requestedPiece = p
      else if (sawCaptureWord && !capturedPiece) capturedPiece = p
    }
  }

  // 3. Natural piece-takes-piece command without coordinates ("queen takes knight", "bishop takes pawn")
  if (validSquares.length === 0 && anyPseudoSquares.length === 0 && sawCaptureWord && capturedPiece) {
    let capCandidates = legalMoves.filter(m => m.captured === capturedPiece)
    if (requestedPiece) capCandidates = capCandidates.filter(m => m.piece === requestedPiece)
    const grouped = groupByFromTo(capCandidates)
    if (grouped.size === 1) {
      const chosen = pickPromotion(Array.from(grouped.values())[0], promoPiece)
      return {
        kind: 'move',
        move: chosen,
        from: chosen.from as Square,
        to: chosen.to as Square,
        promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        spoken,
      }
    }
    if (grouped.size > 1) {
      const unique = Array.from(grouped.values()).map(g => g[0])
      const hints = unique.map(m => `${m.from} ${m.to}`).join(' or ')
      return {
        kind: 'ambiguous',
        candidates: unique,
        message: `Multiple captures possible. Say ${hints}.`,
        spoken,
      }
    }
  }

  // 4. Exact single-square destination ("queen to f3", "knight f3", "e4")
  if (validSquares.length === 1) {
    const targetSq = validSquares[0]
    let disambigFile: string | null = null
    for (const w of rawTokens) {
      if (w === targetSq) break
      if (/^[a-h]$/.test(w)) {
        disambigFile = w
        break
      }
    }

    let candidates = legalMoves.filter(m => m.to === targetSq)
    const allToSquare = candidates
    if (requestedPiece) {
      candidates = candidates.filter(m => m.piece === requestedPiece)
    } else if (candidates.some(m => m.piece === 'p') && !sawCaptureWord) {
      const pawnOnly = candidates.filter(m => m.piece === 'p')
      if (pawnOnly.length > 0) candidates = pawnOnly
    }
    if (disambigFile) {
      const byFile = candidates.filter(m => m.from[0] === disambigFile)
      if (byFile.length > 0) candidates = byFile
    }

    const grouped = groupByFromTo(candidates)
    if (grouped.size === 1) {
      const chosen = pickPromotion(Array.from(grouped.values())[0], promoPiece)
      return {
        kind: 'move',
        move: chosen,
        from: chosen.from as Square,
        to: chosen.to as Square,
        promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        spoken,
      }
    }
    if (grouped.size > 1) {
      const unique = Array.from(grouped.values()).map(g => g[0])
      const hints = unique.map(m => `${m.from} ${m.to}`).join(' or ')
      return {
        kind: 'ambiguous',
        candidates: unique,
        message: `Multiple pieces can reach ${targetSq}. Say ${hints}.`,
        spoken,
      }
    }

    // Smart Adaptive fallback: if user said "queen to e3" (misheard f3->e3), check acoustically confused files on the same rank!
    if (sensitivity === 'adaptive' && requestedPiece) {
      const confusedFiles = CONFUSED_FILE_MAP[targetSq[0]] || []
      const rank = targetSq[1]
      const fuzzyMatches = legalMoves.filter(
        m => m.piece === requestedPiece && m.to[1] === rank && confusedFiles.includes(m.to[0]),
      )
      const fuzzyGrouped = groupByFromTo(fuzzyMatches)
      if (fuzzyGrouped.size === 1) {
        const chosen = pickPromotion(Array.from(fuzzyGrouped.values())[0], promoPiece)
        return {
          kind: 'move',
          move: chosen,
          from: chosen.from as Square,
          to: chosen.to as Square,
          promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          spoken,
          fuzzy: true,
        }
      }
    }

    // Helpful diagnostic message explaining WHY it wasn't legal!
    if (requestedPiece && allToSquare.length > 0) {
      const altNames = Array.from(new Set(allToSquare.map(m => PIECE_LABEL[m.piece]))).join('/')
      return {
        kind: 'nomatch',
        message: `Heard "${spoken}" — ${PIECE_LABEL[requestedPiece]} can't reach ${targetSq} (${altNames} can).`,
        spoken,
      }
    }
    return {
      kind: 'nomatch',
      message: requestedPiece
        ? `Heard "${spoken}" — ${PIECE_LABEL[requestedPiece]} can't legally move to ${targetSq}.`
        : `Heard "${spoken}" — no legal move to ${targetSq}.`,
      spoken,
    }
  }

  // 5. Smart Adaptive recovery for non-chess confused file letters like "queen to s3" -> Qf3 or "knight to v3" -> Nf3!
  if (sensitivity === 'adaptive' && anyPseudoSquares.length >= 1) {
    const pseudo = anyPseudoSquares[anyPseudoSquares.length - 1]
    const letter = pseudo[0]
    const rank = pseudo[1]
    const mappedFiles = CONFUSED_FILE_MAP[letter] || []
    if (mappedFiles.length > 0) {
      let fuzzy = legalMoves.filter(m => m.to[1] === rank && mappedFiles.includes(m.to[0]))
      if (requestedPiece) fuzzy = fuzzy.filter(m => m.piece === requestedPiece)
      const grouped = groupByFromTo(fuzzy)
      if (grouped.size === 1) {
        const chosen = pickPromotion(Array.from(grouped.values())[0], promoPiece)
        return {
          kind: 'move',
          move: chosen,
          from: chosen.from as Square,
          to: chosen.to as Square,
          promotion: chosen.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          spoken,
          fuzzy: true,
        }
      }
    }
  }

  return { kind: 'nomatch', message: `Heard "${spoken}" — try "e2 to e4" or "queen f3".`, spoken }
}

/**
 * Evaluates ALL SpeechRecognition alternatives (top 5 hypotheses from the speech engine):
 * 1) Prefers an exact legal move from any alternative
 * 2) Falls back to a Smart Adaptive phonetic match from any alternative
 * 3) Returns ambiguity/diagnostic feedback from the primary hypothesis
 */
export function parseVoiceChessAlternatives(
  chess: Chess,
  alternatives: string[],
  options: { requireWakeWord?: boolean; sensitivity?: VoiceSensitivity } = {},
): VoiceParseResult {
  const clean = alternatives.map(a => a.trim()).filter(Boolean)
  if (clean.length === 0) return { kind: 'ignored', reason: 'empty', spoken: '' }

  // Pass 1: Strict exact legal move across ALL hypotheses
  for (const alt of clean) {
    const strictRes = parseVoiceChessCommand(chess, alt, {
      requireWakeWord: options.requireWakeWord,
      sensitivity: 'strict',
    })
    if (strictRes.kind === 'move') return strictRes
  }

  // Pass 2: Smart Adaptive phonetic recovery across ALL hypotheses
  if ((options.sensitivity ?? 'adaptive') === 'adaptive') {
    for (const alt of clean) {
      const adaptRes = parseVoiceChessCommand(chess, alt, {
        requireWakeWord: options.requireWakeWord,
        sensitivity: 'adaptive',
      })
      if (adaptRes.kind === 'move') return adaptRes
    }
  }

  // Pass 3: Return best diagnostic (ambiguity or helpful nomatch) from primary transcript
  return parseVoiceChessCommand(chess, clean[0], options)
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as any
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)
}

export function createSpeechRecognizer(options: {
  continuous: boolean
  lang?: VoiceAccent
  onResult: (alternatives: string[], isFinal: boolean) => void
  onEnd: () => void
  onError: (message: string) => void
}): { start: () => void; stop: () => void } | null {
  if (typeof window === 'undefined') return null
  const w = window as any
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) return null

  const rec = new Ctor()
  rec.lang =
    options.lang && options.lang !== 'auto'
      ? options.lang
      : typeof navigator !== 'undefined' && navigator.language
        ? navigator.language
        : 'en-NG'
  rec.continuous = options.continuous
  rec.interimResults = true
  rec.maxAlternatives = 5

  rec.onresult = (event: any) => {
    const idx = event.resultIndex ?? event.results.length - 1
    const res = event.results[idx]
    if (!res) return
    const alts: string[] = []
    for (let i = 0; i < res.length; i++) {
      const t = String(res[i]?.transcript || '').trim()
      if (t && !alts.includes(t)) alts.push(t)
    }
    if (alts.length > 0) {
      options.onResult(alts, Boolean(res.isFinal))
    }
  }

  rec.onerror = (event: any) => {
    const code = String(event?.error || '')
    if (code === 'no-speech' || code === 'aborted') return
    if (code === 'not-allowed' || code === 'service-not-allowed') {
      options.onError('Microphone permission denied. Allow mic access in browser settings.')
    } else if (code === 'language-not-supported') {
      options.onError('Switching to default English voice model…')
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
