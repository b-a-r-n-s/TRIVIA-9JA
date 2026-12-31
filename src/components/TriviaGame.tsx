import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Clock, HelpCircle, MinusCircle, RotateCcw, Trophy } from 'lucide-react'
import { api, SOLO_RETRY_COST, type GameQuestion, type TriviaMode } from '../lib/api'
import { sfx } from '../lib/sound'

export function TriviaGame({
  mode,
  level,
  initialCoins,
  onCoinsChange,
  onSessionRefresh,
  onExit,
  onPromptSaveAccount,
  isGuest,
}: {
  mode: TriviaMode
  level: number | null
  initialCoins: number
  onCoinsChange: (coins: number) => void
  onSessionRefresh: () => void
  onExit: () => void
  onPromptSaveAccount: () => void
  isGuest: boolean
}) {
  const isCommunity = mode === 'community'
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [questions, setQuestions] = useState<GameQuestion[]>([])
  const [index, setIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [answerFeedback, setAnswerFeedback] = useState<{
    correct: boolean
    correctAnswer: string
    explanation: string | null
    coinsAwarded: number
  } | null>(null)
  const [eliminated, setEliminated] = useState<number[]>([])
  const [clue, setClue] = useState<string | null>(null)
  const [score, setScore] = useState(0)
  const [roundCoins, setRoundCoins] = useState(0)
  const [coins, setCoins] = useState(initialCoins)
  const [secondsLeft, setSecondsLeft] = useState(isCommunity ? 180 : 120)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [retryBusy, setRetryBusy] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<{
    timedOut: boolean
    score: number
    passed?: boolean
    bonusCoins?: number
    rank?: number
    totalPlayers?: number
  } | null>(null)

  const deadlineRef = useRef<number | null>(null)
  const finishingRef = useRef(false)
  const scoreRef = useRef(0)

  const syncCoins = (next: number) => {
    setCoins(next)
    onCoinsChange(next)
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      setExhausted(false)
      try {
        if (isCommunity) {
          const started = await api.startCommunity('en')
          if (cancelled) return
          setAttemptId(started.attempt.id)
          setQuestions(started.questions)
          syncCoins(started.coins)
          deadlineRef.current = Date.parse(started.attempt.expires_at)
          setSecondsLeft(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)))
        } else {
          const res = await api.getQuestions('solo', 'en', level, 10)
          if (cancelled) return
          if (res.exhausted || res.questions.length < 10) {
            setExhausted(true)
          } else {
            setQuestions(res.questions)
            deadlineRef.current = Date.now() + 120_000
            setSecondsLeft(120)
          }
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not load questions.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mode, level, isCommunity])

  const finalizeRound = async (timedOut: boolean) => {
    if (finishingRef.current || summary) return
    finishingRef.current = true
    try {
      if (isCommunity && attemptId) {
        const res = await api.finishCommunity(attemptId)
        syncCoins(res.coins)
        setSummary({
          timedOut,
          score: res.score,
          rank: res.rank,
          totalPlayers: res.total_players,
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
          timedOut,
          score: timedOut ? scoreRef.current : res.score,
          passed: !timedOut && res.passed,
          bonusCoins: res.bonus_coins,
        })
      }
      onSessionRefresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish round.')
      finishingRef.current = false
    }
  }

  useEffect(() => {
    if (loading || summary || questions.length === 0 || !deadlineRef.current) return
    const tick = () => {
      const rem = Math.max(0, Math.ceil((deadlineRef.current! - Date.now()) / 1000))
      setSecondsLeft(rem)
      if (rem <= 0) {
        void finalizeRound(true)
      }
    }
    tick()
    const id = window.setInterval(tick, 300)
    return () => window.clearInterval(id)
  }, [loading, summary, questions.length, attemptId])

  const question = questions[index]

  const chooseOption = async (optIdx: number) => {
    if (!question || selected !== null || eliminated.includes(optIdx) || busy || secondsLeft <= 0) return
    const chosen = question.options[optIdx]
    setSelected(chosen)
    setBusy(true)
    setError(null)
    try {
      const res = await api.submitAnswer({
        question_id: question.id,
        mode,
        level,
        ...(isCommunity && attemptId ? { attempt_id: attemptId } : {}),
        answer: chosen,
        idempotency_key: crypto.randomUUID(),
      })
      if (res.correct) {
        sfx.correct()
        scoreRef.current += 1
        setScore(s => s + 1)
      } else {
        sfx.wrong()
      }
      if (res.coins_awarded > 0) {
        setRoundCoins(c => c + res.coins_awarded)
      }
      syncCoins(res.coins_remaining)
      setAnswerFeedback({
        correct: res.correct,
        correctAnswer: res.correct_answer,
        explanation: res.explanation,
        coinsAwarded: res.coins_awarded,
      })
    } catch (e) {
      setSelected(null)
      setError(e instanceof Error ? e.message : 'Could not submit answer.')
    } finally {
      setBusy(false)
    }
  }

  const advance = () => {
    sfx.click()
    if (index >= questions.length - 1) {
      void finalizeRound(false)
      return
    }
    setIndex(i => i + 1)
    setSelected(null)
    setAnswerFeedback(null)
    setEliminated([])
    setClue(null)
    setError(null)
  }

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
      setClue(res.clue || "Consider Nigeria's key historical and geographic milestones.")
      syncCoins(res.coins_remaining)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch clue.')
    } finally {
      setBusy(false)
    }
  }

  const handleUnlockRetry = async () => {
    if (!level || retryBusy || coins < SOLO_RETRY_COST) return
    setRetryBusy(true)
    setError(null)
    try {
      const res = await api.unlockSoloRetry('en', level)
      syncCoins(res.coins_remaining)
      setQuestions(res.questions)
      setExhausted(false)
      setIndex(0)
      scoreRef.current = 0
      setScore(0)
      setRoundCoins(0)
      setSelected(null)
      setAnswerFeedback(null)
      setEliminated([])
      setClue(null)
      finishingRef.current = false
      deadlineRef.current = Date.now() + 120_000
      setSecondsLeft(120)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not unlock retry.')
    } finally {
      setRetryBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="panel result-card">
        <span className="eyebrow">{isCommunity ? 'COMMUNITY RANKED' : `SOLO LEVEL ${level}`}</span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          Preparing your round…
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          Drawing fresh questions from the Trivia 9ja Neon pool.
        </p>
      </div>
    )
  }

  if (exhausted && !isCommunity) {
    return (
      <div className="panel result-card">
        <span className="eyebrow brass">SOLO LEVEL {level}</span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          Level pool exhausted
        </h2>
        <p className="muted" style={{ margin: '10px auto 20px', maxWidth: '40ch' }}>
          You have already attempted every unseen question in Level {level}. Unlock a fresh retry
          round with coins.
        </p>
        <div className="result-metrics" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div>
            <b>{SOLO_RETRY_COST}</b>
            <span>RETRY COST</span>
          </div>
          <div>
            <b>{coins}</b>
            <span>YOUR COINS</span>
          </div>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-brass"
            disabled={retryBusy || coins < SOLO_RETRY_COST}
            onClick={handleUnlockRetry}
          >
            <RotateCcw size={16} />
            {retryBusy ? 'Unlocking…' : coins < SOLO_RETRY_COST ? 'Not enough coins' : `Unlock Retry (${SOLO_RETRY_COST})`}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onExit}>
            Back to Trivia
          </button>
        </div>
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
          Back to {isCommunity ? 'Arena' : 'Trivia Hub'}
        </button>
      </div>
    )
  }

  if (summary) {
    const pct = Math.round((summary.score / Math.max(questions.length, 1)) * 100)
    const headline = summary.timedOut
      ? 'Time expired.'
      : isCommunity
        ? `Ranked #${summary.rank ?? 1} of ${summary.totalPlayers ?? 1}`
        : summary.passed
          ? `Level ${level} cleared!`
          : 'Almost there—try again.'

    return (
      <div className="panel result-card">
        <span className="eyebrow">{isCommunity ? 'COMMUNITY RANKED RESULT' : `SOLO LEVEL ${level}`}</span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          {headline}
        </h2>
        <p className="muted" style={{ marginTop: 8 }}>
          You scored <strong>{summary.score}/{questions.length}</strong> ({pct}%).
          {!isCommunity && !summary.passed && ' Score at least 6/10 before time runs out to unlock the next level.'}
          {!isCommunity && summary.bonusCoins ? ` +${summary.bonusCoins} bonus coins awarded!` : ''}
        </p>

        <div className="result-metrics">
          <div>
            <b>
              {summary.score}/{questions.length}
            </b>
            <span>SCORE</span>
          </div>
          <div>
            <b>{isCommunity ? `#${summary.rank ?? 1}` : `+${roundCoins + (summary.bonusCoins || 0)}`}</b>
            <span>{isCommunity ? 'NATIONAL RANK' : 'COINS EARNED'}</span>
          </div>
          <div>
            <b>{coins}</b>
            <span>BALANCE</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={onExit}>
            Back to Trivia Hub <ArrowRight size={15} />
          </button>
          {isGuest && (
            <button type="button" className="btn btn-brass" onClick={onPromptSaveAccount}>
              <Trophy size={15} /> Save Progress to Account
            </button>
          )}
        </div>
      </div>
    )
  }

  if (!question) return null

  const formattedTime = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
  const progressPct = ((index + 1) / questions.length) * 100

  const handleTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `rotateX(${(-ny * 4.5).toFixed(2)}deg) rotateY(${(nx * 5.5).toFixed(2)}deg)`
  }

  const resetTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = 'rotateX(0deg) rotateY(0deg)'
  }

  return (
    <div className="trivia-stage">
      <div className="stage-bar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          <ArrowLeft size={16} /> Exit
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="pillar-tag">{isCommunity ? 'COMMUNITY RANKED' : `SOLO LEVEL ${level}`}</span>
          <span className={`timer-badge ${secondsLeft <= 20 ? 'urgent' : ''}`}>
            <Clock size={14} /> {formattedTime}
          </span>
        </div>
      </div>

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div
        key={question.id}
        className="question-monolith"
        onPointerMove={handleTilt}
        onPointerLeave={resetTilt}
      >
        <div className="question-meta-row">
          <span>{question.category.toUpperCase()}</span>
          <span>
            QUESTION {index + 1} / {questions.length} · SCORE {score}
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
                onClick={() => chooseOption(optIdx)}
              >
                <span className="option-key">{String.fromCharCode(65 + optIdx)}</span>
                <span>{option}</span>
              </button>
            )
          })}
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {answerFeedback && (
          <div className={`explanation-box ${answerFeedback.correct ? 'good' : 'bad'}`}>
            <div>
              <strong>
                {answerFeedback.correct
                  ? `Correct! ${answerFeedback.coinsAwarded ? `+${answerFeedback.coinsAwarded} coins` : ''}`
                  : `Answer: ${answerFeedback.correctAnswer}`}
              </strong>
              {answerFeedback.explanation && <p>{answerFeedback.explanation}</p>}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={advance} style={{ flexShrink: 0 }}>
              {index >= questions.length - 1 ? 'Finish' : 'Next'} <ArrowRight size={15} />
            </button>
          </div>
        )}

        {!answerFeedback && (
          <div className="lifelines-bar">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy || eliminated.length >= 2 || coins < 1}
                onClick={handleEliminate}
              >
                <MinusCircle size={15} /> Eliminate ({2 - eliminated.length} left · 1 coin)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy || clue !== null || coins < 2}
                onClick={handleClue}
              >
                <HelpCircle size={15} /> Clue (2 coins)
              </button>
            </div>
            <span className="muted" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              BALANCE: {coins} COINS
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
