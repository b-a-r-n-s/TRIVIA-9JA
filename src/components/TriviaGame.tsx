import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  HelpCircle,
  MinusCircle,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react'
import { api, type GameQuestion, type TriviaMode } from '../lib/api'
import { sfx } from '../lib/sound'

const QUESTION_TIME_MS = 12_000
const AUTO_NEXT_CORRECT_MS = 1400
const AUTO_NEXT_WRONG_MS = 2200

type DopamineBurst = {
  id: number
  label: string
  sub?: string
  tone: 'lightning' | 'streak' | 'good' | 'bad'
}

export function TriviaGame({
  mode,
  level,
  initialCoins,
  onCoinsChange,
  onSessionRefresh,
  onExit,
  onPromptSaveAccount,
  onPlayNextLevel,
  isGuest,
}: {
  mode: TriviaMode
  level: number | null
  initialCoins: number
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onExit: () => void
  onPromptSaveAccount: () => void
  onPlayNextLevel?: (nextLevel: number) => void
  isGuest: boolean
}) {
  const isCommunity = mode === 'community'
  const [runSeed, setRunSeed] = useState(0)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [questions, setQuestions] = useState<GameQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [answerFeedback, setAnswerFeedback] = useState<{
    correct: boolean
    timedOut?: boolean
    correctAnswer: string
    explanation: string | null
    coinsAwarded: number
    speedTier?: 'lightning' | 'fast' | 'normal'
  } | null>(null)
  const [eliminated, setEliminated] = useState<number[]>([])
  const [clue, setClue] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [roundCoins, setRoundCoins] = useState(0)
  const [coins, setCoins] = useState(initialCoins)
  const [fuseMsLeft, setFuseMsLeft] = useState(QUESTION_TIME_MS)
  const [autoAdvanceMs, setAutoAdvanceMs] = useState<number | null>(null)
  const [burst, setBurst] = useState<DopamineBurst | null>(null)
  const [cardAnim, setCardAnim] = useState<'idle' | 'hit' | 'miss'>('idle')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<{
    score: number
    passed?: boolean
    bonusCoins?: number
    rank?: number
    totalPlayers?: number
    bestStreak: number
    avgSeconds: number
  } | null>(null)

  const qStartRef = useRef<number>(Date.now())
  const lastTickSecRef = useRef<number>(99)
  const finishingRef = useRef(false)
  const scoreRef = useRef(0)
  const streakRef = useRef(0)
  const bestStreakRef = useRef(0)
  const responseTimesRef = useRef<number[]>([])
  const autoAdvanceTimerRef = useRef<number | null>(null)

  const syncCoins = useCallback(
    (next: number) => {
      setCoins(next)
      onCoinsChange(next)
    },
    [onCoinsChange],
  )

  const clearAutoAdvance = () => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current)
      autoAdvanceTimerRef.current = null
    }
    setAutoAdvanceMs(null)
  }

  // Load round questions
  useEffect(() => {
    let cancelled = false
    clearAutoAdvance()
    finishingRef.current = false
    scoreRef.current = 0
    streakRef.current = 0
    bestStreakRef.current = 0
    responseTimesRef.current = []

    setLoading(true)
    setError(null)
    setSummary(null)
    setIndex(0)
    setScore(0)
    setStreak(0)
    setRoundCoins(0)
    setSelected(null)
    setAnswerFeedback(null)
    setEliminated([])
    setClue(null)
    setBurst(null)
    setCardAnim('idle')

    ;(async () => {
      try {
        if (isCommunity) {
          const started = await api.startCommunity('en')
          if (cancelled) return
          setAttemptId(started.attempt.id)
          setQuestions(started.questions)
          syncCoins(started.coins)
        } else {
          const res = await api.getQuestions('solo', 'en', level, 10)
          if (cancelled) return
          if (res.questions.length === 0) {
            setError('No questions available for this level right now.')
          } else {
            setQuestions(res.questions)
          }
        }
        qStartRef.current = Date.now()
        lastTickSecRef.current = 99
        setFuseMsLeft(QUESTION_TIME_MS)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load questions.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
      clearAutoAdvance()
    }
  }, [mode, level, isCommunity, runSeed, syncCoins])

  const finalizeRound = useCallback(async () => {
    if (finishingRef.current) return
    finishingRef.current = true
    clearAutoAdvance()

    const avgMs =
      responseTimesRef.current.length > 0
        ? responseTimesRef.current.reduce((a, b) => a + b, 0) / responseTimesRef.current.length
        : QUESTION_TIME_MS
    const avgSeconds = Math.round((avgMs / 1000) * 10) / 10

    try {
      if (isCommunity && attemptId) {
        const res = await api.finishCommunity(attemptId)
        syncCoins(res.coins)
        sfx.victory()
        setSummary({
          score: res.score,
          rank: res.rank,
          totalPlayers: res.total_players,
          bestStreak: bestStreakRef.current,
          avgSeconds,
        })
      } else if (!isCommunity && level) {
        const res = await api.finishSoloLevel(
          'en',
          level,
          questions.map(q => q.id),
        )
        syncCoins(res.coins)
        if (res.passed) sfx.victory()
        setSummary({
          score: scoreRef.current,
          passed: scoreRef.current >= 6 || res.passed,
          bonusCoins: res.bonus_coins,
          bestStreak: bestStreakRef.current,
          avgSeconds,
        })
      }
      onSessionRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish round.')
      finishingRef.current = false
    }
  }, [attemptId, isCommunity, level, onSessionRefresh, questions, syncCoins])

  const advance = useCallback(() => {
    clearAutoAdvance()
    setBurst(null)
    setCardAnim('idle')
    if (index >= questions.length - 1) {
      void finalizeRound()
      return
    }
    setIndex(i => i + 1)
    setSelected(null)
    setAnswerFeedback(null)
    setEliminated([])
    setClue(null)
    setError(null)
    qStartRef.current = Date.now()
    lastTickSecRef.current = 99
    setFuseMsLeft(QUESTION_TIME_MS)
  }, [finalizeRound, index, questions.length])

  const question = questions[index]

  const submitChoice = useCallback(
    async (chosenAnswer: string, isTimeout = false) => {
      if (!question || selected !== null || busy) return
      const elapsedMs = isTimeout ? QUESTION_TIME_MS : Math.max(250, Date.now() - qStartRef.current)
      responseTimesRef.current.push(elapsedMs)
      setSelected(chosenAnswer)
      setBusy(true)
      setError(null)

      const projectedStreak = isTimeout ? 0 : streakRef.current + 1

      try {
        const res = await api.submitAnswer({
          question_id: question.id,
          mode,
          level,
          ...(isCommunity && attemptId ? { attempt_id: attemptId } : {}),
          answer: chosenAnswer,
          idempotency_key: crypto.randomUUID(),
          streak: projectedStreak,
          response_ms: elapsedMs,
        })

        if (res.correct) {
          const nextStreak = streakRef.current + 1
          streakRef.current = nextStreak
          if (nextStreak > bestStreakRef.current) {
            bestStreakRef.current = nextStreak
          }
          setStreak(nextStreak)
          scoreRef.current += 1
          setScore(s => s + 1)
          sfx.streak(nextStreak)
          setCardAnim('hit')

          const isLightning = res.speed_tier === 'lightning'
          const isFast = res.speed_tier === 'fast'
          setBurst({
            id: Date.now(),
            label:
              nextStreak >= 3
                ? `🔥 ${nextStreak}x STREAK!`
                : isLightning
                  ? '⚡ LIGHTNING!'
                  : isFast
                    ? '⚡ FAST!'
                    : 'NICE!',
            sub: res.coins_awarded > 0 ? `+${res.coins_awarded} coins` : undefined,
            tone: nextStreak >= 3 ? 'streak' : isLightning ? 'lightning' : 'good',
          })
        } else {
          streakRef.current = 0
          setStreak(0)
          if (isTimeout) sfx.timeout()
          else sfx.wrong()
          setCardAnim('miss')
          setBurst({
            id: Date.now(),
            label: isTimeout ? 'TIME UP!' : 'MISSED',
            tone: 'bad',
          })
        }

        if (res.coins_awarded > 0) {
          setRoundCoins(c => c + res.coins_awarded)
        }
        syncCoins(res.coins_remaining)

        setAnswerFeedback({
          correct: res.correct,
          timedOut: isTimeout,
          correctAnswer: res.correct_answer,
          explanation: res.explanation,
          coinsAwarded: res.coins_awarded,
          speedTier: res.speed_tier,
        })

        // Schedule smooth auto-advance to preserve high-dopamine momentum
        const delayMs = res.correct ? AUTO_NEXT_CORRECT_MS : AUTO_NEXT_WRONG_MS
        setAutoAdvanceMs(delayMs)
        autoAdvanceTimerRef.current = window.setTimeout(() => {
          advance()
        }, delayMs)
      } catch (e) {
        setSelected(null)
        setError(e instanceof Error ? e.message : 'Could not submit answer.')
      } finally {
        setBusy(false)
      }
    },
    [advance, attemptId, busy, isCommunity, level, mode, question, selected, syncCoins],
  )

  // Smooth 60fps per-question 12-second fuse bar
  useEffect(() => {
    if (loading || summary || !question || selected !== null || answerFeedback) return
    let raf = 0
    const tick = () => {
      const elapsed = Date.now() - qStartRef.current
      const rem = Math.max(0, QUESTION_TIME_MS - elapsed)
      setFuseMsLeft(rem)

      const secLeft = Math.ceil(rem / 1000)
      if (secLeft <= 3 && secLeft > 0 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft
        sfx.tick()
      }

      if (rem <= 0) {
        void submitChoice('__TIMEOUT__', true)
        return
      }
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
  }, [loading, summary, question, selected, answerFeedback, submitChoice])

  // Keyboard blitz shortcuts: 1-4 / A-D to answer, Space/Enter to skip auto-advance
  useEffect(() => {
    if (loading || summary || !question) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (answerFeedback) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          advance()
        }
        return
      }
      const key = e.key.toLowerCase()
      const idxMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 }
      const idx = idxMap[key]
      if (idx !== undefined && idx < question.options.length && !eliminated.includes(idx)) {
        e.preventDefault()
        void submitChoice(question.options[idx], false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [advance, answerFeedback, eliminated, loading, question, submitChoice, summary])

  const handleEliminate = async () => {
    if (!question || selected !== null || eliminated.length >= 2 || busy || coins < 1) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.useHint({
        question_id: question.id,
        hint_type: 'eliminate',
        already_eliminated: eliminated,
        idempotency_key: crypto.randomUUID(),
      })
      sfx.hint()
      if (res.eliminated_option !== null && res.eliminated_option !== undefined) {
        setEliminated(prev => [...prev, Number(res.eliminated_option)])
      }
      syncCoins(res.coins_remaining)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not apply hint.')
    } finally {
      setBusy(false)
    }
  }

  const handleClue = async () => {
    if (!question || selected !== null || clue !== null || busy || coins < 2) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.useHint({
        question_id: question.id,
        hint_type: 'clue',
        idempotency_key: crypto.randomUUID(),
      })
      sfx.hint()
      setClue(res.clue || 'Trust your first instinct!')
      syncCoins(res.coins_remaining)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch clue.')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="panel result-card">
        <span className="eyebrow">{isCommunity ? 'RANKED BLITZ' : `LEVEL ${level} BLITZ`}</span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          Locking in questions…
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          12 seconds per question. Answer fast to stack lightning &amp; streak bonuses.
        </p>
      </div>
    )
  }

  if (error && questions.length === 0) {
    return (
      <div className="panel result-card">
        <span className="eyebrow">UNAVAILABLE</span>
        <h2 className="h2-section" style={{ marginTop: 8 }}>
          Could not start round
        </h2>
        <div className="alert alert-error">{error}</div>
        <button type="button" className="btn btn-primary" onClick={onExit}>
          Back to Trivia
        </button>
      </div>
    )
  }

  if (summary) {
    const pct = Math.round((summary.score / Math.max(questions.length, 1)) * 100)
    const headline = isCommunity
      ? `Ranked #${summary.rank ?? 1} of ${summary.totalPlayers ?? 1}`
      : summary.passed
        ? `Level ${level} Cleared!`
        : 'Run It Back.'
    const canAdvanceLevel = !isCommunity && summary.passed && level !== null && level < 10 && onPlayNextLevel

    return (
      <div className="panel result-card">
        <span className="eyebrow">
          {isCommunity ? 'RANKED BLITZ RESULT' : `LEVEL ${level} BLITZ`}
        </span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          {headline}
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          {summary.score}/{questions.length} correct ({pct}%) · Avg speed{' '}
          <strong>{summary.avgSeconds.toFixed(1)}s</strong>
          {!isCommunity && !summary.passed && ' · Hit 6/10 to unlock the next level.'}
          {!isCommunity && summary.bonusCoins ? ` · +${summary.bonusCoins} clear bonus!` : ''}
        </p>

        <div className="result-metrics" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <div>
            <b>
              {summary.score}/{questions.length}
            </b>
            <span>SCORE</span>
          </div>
          <div>
            <b style={{ color: 'var(--brass-hi)' }}>{summary.bestStreak}x</b>
            <span>MAX STREAK</span>
          </div>
          <div>
            <b>{summary.avgSeconds.toFixed(1)}s</b>
            <span>AVG SPEED</span>
          </div>
          <div>
            <b>+{roundCoins + (summary.bonusCoins || 0)}</b>
            <span>COINS</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          {canAdvanceLevel && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onPlayNextLevel(level + 1)}
            >
              <Zap size={15} /> Level {level + 1} <ArrowRight size={15} />
            </button>
          )}
          <button
            type="button"
            className={`btn ${canAdvanceLevel ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => {
              sfx.click()
              setRunSeed(s => s + 1)
            }}
          >
            <RotateCcw size={15} /> Run It Back
          </button>
          <button type="button" className="btn btn-ghost" onClick={onExit}>
            Hub
          </button>
          {isGuest && (
            <button type="button" className="btn btn-brass" onClick={onPromptSaveAccount}>
              <Trophy size={15} /> Save Account
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!question) return null

  const fusePct = Math.max(0, Math.min(100, (fuseMsLeft / QUESTION_TIME_MS) * 100))
  const fuseSecDisplay = (fuseMsLeft / 1000).toFixed(1)
  const fuseState = fusePct <= 30 ? 'danger' : fusePct <= 55 ? 'warn' : 'ok'

  return (
    <div className="trivia-stage">
      {/* Top Blitz HUD */}
      <div className="stage-bar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          <ArrowLeft size={16} /> Exit
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {streak >= 2 && (
            <span className={`streak-pill ${streak >= 4 ? 'on-fire' : ''}`}>
              <Flame size={14} /> {streak}x STREAK
            </span>
          )}
          <span className="pillar-tag">
            {index + 1}/{questions.length} · {score} PTS
          </span>
          <span className={`timer-badge ${fuseState === 'danger' ? 'urgent' : ''}`}>
            <Zap size={13} /> {fuseSecDisplay}s
          </span>
        </div>
      </div>

      {/* Segmented question pip strip */}
      <div className="blitz-pips" aria-hidden="true">
        {questions.map((q, i) => (
          <span
            key={q.id}
            className={`blitz-pip ${i < index ? 'done' : i === index ? 'active' : ''}`}
          />
        ))}
      </div>

      <div
        key={question.id}
        className={`question-monolith blitz-card ${
          cardAnim === 'hit' ? 'card-hit' : cardAnim === 'miss' ? 'card-miss' : ''
        }`}
      >
        {/* 12-Second Live Draining Fuse Bar */}
        <div className="fuse-track" aria-hidden="true">
          <div className={`fuse-fill ${fuseState}`} style={{ width: `${fusePct}%` }} />
        </div>

        {/* Floating Dopamine Reward Popup */}
        {burst && (
          <div key={burst.id} className={`dopamine-burst tone-${burst.tone}`} aria-live="polite">
            <span>{burst.label}</span>
            {burst.sub && <em>{burst.sub}</em>}
          </div>
        )}

        <div className="question-meta-row">
          <span>{question.category.toUpperCase()}</span>
          <span>
            {streak >= 2
              ? `COMBO +${Math.min(streak - 1, 5)} BONUS ACTIVE`
              : fuseMsLeft >= QUESTION_TIME_MS - 3500 && !answerFeedback
                ? '⚡ LIGHTNING WINDOW (+4)'
                : isCommunity
                  ? 'RANKED BLITZ'
                  : `LEVEL ${level}`}
          </span>
        </div>

        <h1 className="question-prompt">{question.prompt}</h1>

        {clue && (
          <div className="clue-banner">
            <strong>Clue:</strong> {clue}
          </div>
        )}

        <div className="options-grid">
          {question.options.map((option, optIdx) => {
            const isEliminated = eliminated.includes(optIdx)
            let stateClass = ''
            if (answerFeedback) {
              if (option === answerFeedback.correctAnswer) stateClass = 'correct'
              else if (selected === option) stateClass = 'wrong'
            }
            return (
              <button
                key={`${question.id}-${optIdx}`}
                type="button"
                className={`option-btn ${stateClass} ${isEliminated ? 'eliminated' : ''}`}
                disabled={selected !== null || isEliminated || busy}
                onClick={() => void submitChoice(option, false)}
              >
                <span className="option-key">{String.fromCharCode(65 + optIdx)}</span>
                <span>{option}</span>
              </button>
            )
          })}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {answerFeedback ? (
          <div className={`explanation-box blitz-feedback ${answerFeedback.correct ? 'good' : 'bad'}`}>
            <div style={{ flex: 1 }}>
              <strong>
                {answerFeedback.correct
                  ? `${
                      answerFeedback.speedTier === 'lightning'
                        ? '⚡ Lightning! '
                        : answerFeedback.speedTier === 'fast'
                          ? '🔥 Fast! '
                          : 'Spot on! '
                    }${answerFeedback.coinsAwarded ? `+${answerFeedback.coinsAwarded} coins` : ''}`
                  : answerFeedback.timedOut
                    ? `Time's up · Answer: ${answerFeedback.correctAnswer}`
                    : `Answer: ${answerFeedback.correctAnswer}`}
              </strong>
              {answerFeedback.explanation && <p>{answerFeedback.explanation}</p>}
              {autoAdvanceMs && (
                <div className="auto-next-track">
                  <div
                    className="auto-next-fill"
                    style={{ animationDuration: `${autoAdvanceMs}ms` }}
                  />
                </div>
              )}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={advance} style={{ flexShrink: 0 }}>
              {index >= questions.length - 1 ? 'Results' : 'Next'} <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <div className="lifelines-bar">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy || eliminated.length >= 2 || coins < 1}
                onClick={handleEliminate}
              >
                <MinusCircle size={15} /> 50/50 ({2 - eliminated.length} · 1c)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy || clue !== null || coins < 2}
                onClick={handleClue}
              >
                <HelpCircle size={15} /> Clue (2c)
              </button>
            </div>
            <span className="muted" style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
              KEYS 1–4 · {coins} COINS
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
