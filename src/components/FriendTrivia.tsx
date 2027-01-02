import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { ArrowLeft, ArrowRight, Check, Clock, Copy, Share2, Users, XCircle } from 'lucide-react'
import { api, type FriendChallenge, type GameQuestion } from '../lib/api'
import { sfx } from '../lib/sound'

export function FriendTrivia({
  userId,
  initialCode,
  onCoinsChange,
  onActiveRoomChange,
  onExit,
}: {
  userId: string
  initialCode?: string | null
  onCoinsChange: (coins: number) => void
  onActiveRoomChange?: (room: { id: string; label: string } | null) => void
  onExit: () => void
}) {
  const storageKey = `trivia9ja.friendMatch:${userId}`
  const [challenge, setChallenge] = useState<FriendChallenge | null>(null)
  const [inviteCode, setInviteCode] = useState(initialCode || '')
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const [question, setQuestion] = useState<{ q: GameQuestion; position: number } | null>(null)
  const [feedback, setFeedback] = useState<{ correct: boolean; correctAnswer?: string } | null>(null)
  const [score, setScore] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(90)
  const [exhausted, setExhausted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startedRef = useRef<string | null>(null)
  const finishingRef = useRef(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (challenge && challenge.status !== 'cancelled') {
      onActiveRoomChange?.({ id: `trivia:${challenge.id}`, label: 'Trivia Match Chat' })
    } else {
      onActiveRoomChange?.(null)
    }
    return () => onActiveRoomChange?.(null)
  }, [challenge?.id, challenge?.status, onActiveRoomChange])

  const saveChallenge = (next: FriendChallenge) => {
    setChallenge(next)
    localStorage.setItem(storageKey, next.id)
  }

  // Restore saved active/waiting challenge or auto-join URL code
  useEffect(() => {
    let disposed = false
    ;(async () => {
      try {
        if (initialCode) {
          const joined = await api.joinFriend(initialCode)
          if (!disposed) saveChallenge(joined.challenge)
          return
        }
        const prev = localStorage.getItem(storageKey)
        if (prev) {
          const res = await api.getFriendState(prev)
          if (!disposed) {
            if (res.challenge && res.challenge.status !== 'cancelled') {
              setChallenge(res.challenge)
            } else {
              localStorage.removeItem(storageKey)
            }
          }
        }
      } catch (e) {
        if (!disposed) setError(e instanceof Error ? e.message : 'Could not load private match.')
      } finally {
        if (!disposed) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [initialCode, storageKey])

  // Generate QR code when invite code is available
  useEffect(() => {
    if (!challenge?.invite_code) {
      setQrUrl(null)
      return
    }
    const shareLink = `${window.location.origin}/?trivia=${challenge.invite_code}`
    void QRCode.toDataURL(shareLink, { width: 150, margin: 1 }).then(setQrUrl).catch(() => {})
  }, [challenge?.invite_code])

  // Poll match status while waiting, ready, or active
  useEffect(() => {
    if (!challenge || challenge.status === 'completed' || challenge.status === 'cancelled') return
    let active = true
    const id = window.setInterval(async () => {
      try {
        const res = await api.getFriendState(challenge.id)
        if (active && res.challenge) {
          setChallenge(res.challenge)
          if (res.challenge.status === 'completed') {
            const me = await api.me()
            onCoinsChange(me.progress.coins)
          }
        }
      } catch {}
    }, 2000)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [challenge?.id, challenge?.status, onCoinsChange])

  const loadPosition = async (challengeId: string, position: number) => {
    try {
      const res = await api.getFriendQuestion(challengeId, position)
      setQuestion({ q: res.question, position })
      setFeedback(null)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not load question.'
      setQuestion(null)
      if (/no more questions/i.test(msg)) setExhausted(true)
      else if (/expired/i.test(msg)) void finishMatch(challengeId)
      else setError(msg)
    }
  }

  // Kick off question fetching once match transitions to active
  useEffect(() => {
    if (!challenge || challenge.status !== 'active' || startedRef.current === challenge.id) return
    startedRef.current = challenge.id
    ;(async () => {
      try {
        const state = await api.getFriendState(challenge.id)
        const fresh = state.challenge || challenge
        setChallenge(fresh)
        setScore(fresh.creator_id === userId ? fresh.creator_score : fresh.opponent_score)
        if (fresh.expires_at && Date.now() >= Date.parse(fresh.expires_at)) {
          await finishMatch(fresh.id)
          return
        }
        await loadPosition(fresh.id, state.next_position)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not resume match.')
      }
    })()
  }, [challenge?.id, challenge?.status, userId])

  // Real-time countdown
  useEffect(() => {
    if (!challenge || challenge.status !== 'active' || !challenge.expires_at) return
    const tick = () => {
      const rem = Math.max(0, Math.ceil((Date.parse(challenge.expires_at!) - Date.now()) / 1000))
      setSecondsLeft(rem)
      if (rem <= 0) void finishMatch(challenge.id)
    }
    tick()
    const id = window.setInterval(tick, 400)
    return () => window.clearInterval(id)
  }, [challenge?.id, challenge?.status, challenge?.expires_at])

  const finishMatch = async (challengeId: string) => {
    if (finishingRef.current) return
    finishingRef.current = true
    try {
      const res = await api.finishFriend(challengeId)
      if (res.you_won) sfx.victory()
      onCoinsChange(res.coins)
      setChallenge(prev =>
        prev
          ? {
              ...prev,
              status: 'completed',
              creator_score: res.creator_score,
              opponent_score: res.opponent_score,
              winner_id: res.winner_id,
            }
          : prev,
      )
    } catch (e) {
      finishingRef.current = false
      const msg = e instanceof Error ? e.message : 'Could not finish match.'
      if (!/still active/i.test(msg)) setError(msg)
    }
  }

  const handleCreate = async () => {
    setBusy(true)
    setError(null)
    try {
      const res = await api.createFriend('en')
      saveChallenge(res.challenge)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create match.')
    } finally {
      setBusy(false)
    }
  }

  const handleJoin = async () => {
    if (inviteCode.trim().length < 6) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.joinFriend(inviteCode.trim())
      saveChallenge(res.challenge)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join match.')
    } finally {
      setBusy(false)
    }
  }

  const handleStart = async () => {
    if (!challenge) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.startFriend(challenge.id)
      saveChallenge(res.challenge)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start match.')
    } finally {
      setBusy(false)
    }
  }

  const handleCancelAndReset = async () => {
    if (challenge && (challenge.status === 'waiting' || challenge.status === 'ready')) {
      await api.cancelFriend(challenge.id).catch(() => {})
    }
    localStorage.removeItem(storageKey)
    startedRef.current = null
    finishingRef.current = false
    setChallenge(null)
    setQuestion(null)
    setFeedback(null)
    setExhausted(false)
    setScore(0)
    setError(null)
    setInviteCode('')
  }

  const handleAnswer = async (value: string) => {
    if (!challenge || !question || busy || feedback || secondsLeft <= 0) return
    setBusy(true)
    setError(null)
    try {
      const res = await api.submitFriendAnswer(challenge.id, question.position, value)
      if (res.correct) sfx.correct()
      else sfx.wrong()
      setScore(res.score)
      setFeedback({ correct: res.correct, correctAnswer: res.correct_answer })
      timerRef.current = window.setTimeout(() => {
        setBusy(false)
        setFeedback(null)
        if (challenge.expires_at && Date.now() >= Date.parse(challenge.expires_at)) {
          void finishMatch(challenge.id)
        } else {
          void loadPosition(challenge.id, question.position + 1)
        }
      }, 650)
    } catch (e) {
      setBusy(false)
      setError(e instanceof Error ? e.message : 'Could not submit answer.')
    }
  }

  const copyText = async (type: 'code' | 'link') => {
    if (!challenge?.invite_code) return
    const text =
      type === 'link'
        ? `${window.location.origin}/?trivia=${challenge.invite_code}`
        : challenge.invite_code
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      window.setTimeout(() => setCopied(null), 2200)
    } catch {
      setError('Could not copy automatically—select the code manually.')
    }
  }

  if (loading) {
    return (
      <div className="panel result-card">
        <span className="eyebrow">PRIVATE TRIVIA MATCH</span>
        <h2 className="h2-section" style={{ marginTop: 10 }}>
          Loading lobby…
        </h2>
      </div>
    )
  }

  const isHost = challenge?.creator_id === userId

  return (
    <div className="trivia-stage">
      <div className="stage-bar">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onExit}>
          <ArrowLeft size={16} /> Back to Trivia
        </button>
        <span className="pillar-tag">1v1 PRIVATE DUEL · 90 SECONDS</span>
      </div>

      {!challenge ? (
        <div className="panel" style={{ maxWidth: 560, margin: '0 auto' }}>
          <span className="eyebrow">PLAY WITH A FRIEND</span>
          <h2 className="h2-section" style={{ marginTop: 6 }}>
            90-second head-to-head sprint.
          </h2>
          <p className="muted" style={{ marginTop: 8 }}>
            Both players get the exact same shuffled Nigerian trivia questions. Winner takes +30 coins.
          </p>

          <div style={{ marginTop: 22, display: 'grid', gap: 18 }}>
            <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={handleCreate}>
              <Users size={16} /> {busy ? 'Creating…' : 'Create Private Match'} <ArrowRight size={15} />
            </button>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 18 }}>
              <div className="field">
                <label htmlFor="friend-invite-input">Or join with an invite code</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="friend-invite-input"
                    className="input"
                    maxLength={8}
                    placeholder="e.g. K7M2P9"
                    value={inviteCode}
                    onChange={e => setInviteCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
                    style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.14em', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy || inviteCode.trim().length < 6}
                    onClick={handleJoin}
                  >
                    Join
                  </button>
                </div>
              </div>
            </div>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
        </div>
      ) : challenge.status === 'waiting' || challenge.status === 'ready' ? (
        <div className="panel result-card">
          <span className="eyebrow">
            {challenge.status === 'waiting' ? 'WAITING FOR OPPONENT' : 'BOTH PLAYERS READY'}
          </span>
          <h2 className="h2-section" style={{ marginTop: 8 }}>
            {challenge.status === 'waiting'
              ? 'Share your invite.'
              : isHost
                ? 'Ready to launch!'
                : 'Waiting for host to start…'}
          </h2>
          <p className="muted" style={{ marginTop: 6 }}>
            {challenge.status === 'waiting'
              ? 'Send the code, share link, or let your friend scan the QR code below.'
              : `${challenge.opponent_name || 'Your friend'} has joined the lobby.`}
          </p>

          <div className="invite-box">
            <span className="invite-code-text">{challenge.invite_code}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText('code')}>
                {copied === 'code' ? <Check size={14} /> : <Copy size={14} />}
                {copied === 'code' ? 'Copied' : 'Code'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText('link')}>
                {copied === 'link' ? <Check size={14} /> : <Share2 size={14} />}
                {copied === 'link' ? 'Copied' : 'Link'}
              </button>
            </div>
          </div>

          {qrUrl && (
            <div className="qr-wrap">
              <img src={qrUrl} alt="Match invite QR code" width={140} height={140} />
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            {challenge.status === 'ready' && isHost && (
              <button type="button" className="btn btn-primary" disabled={busy} onClick={handleStart}>
                {busy ? 'Starting…' : 'Start 90s Countdown'} <ArrowRight size={15} />
              </button>
            )}
            <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelAndReset}>
              <XCircle size={15} /> Cancel &amp; Leave Match
            </button>
          </div>
        </div>
      ) : challenge.status === 'completed' ? (
        <div className="panel result-card">
          <span className="eyebrow brass">MATCH COMPLETE</span>
          <h2 className="h2-section" style={{ marginTop: 8 }}>
            {!challenge.winner_id
              ? 'It is a draw!'
              : challenge.winner_id === userId
                ? 'Victory! +30 coins'
                : 'Good game!'}
          </h2>
          <div className="result-metrics" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div>
              <b>{challenge.creator_score}</b>
              <span>{isHost ? 'YOU (HOST)' : challenge.creator_name || 'HOST'}</span>
            </div>
            <div>
              <b>{challenge.opponent_score}</b>
              <span>{!isHost ? 'YOU' : challenge.opponent_name || 'OPPONENT'}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={handleCancelAndReset}>
              New Match <ArrowRight size={15} />
            </button>
            <button type="button" className="btn btn-secondary" onClick={onExit}>
              Back to Trivia
            </button>
          </div>
        </div>
      ) : (
        <div className="question-box">
          <div className="question-meta-row">
            <span>
              YOUR SCORE: <strong style={{ color: 'var(--emerald-hi)' }}>{score}</strong>
            </span>
            <span className={`timer-badge ${secondsLeft <= 15 ? 'urgent' : ''}`}>
              <Clock size={14} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          </div>

          {question && secondsLeft > 0 ? (
            <>
              <span className="eyebrow">
                Q{question.position} · {question.q.category}
              </span>
              <h2 className="question-prompt" style={{ marginTop: 8 }}>
                {question.q.prompt}
              </h2>
              <div className="options-grid">
                {question.q.options.map((opt, idx) => {
                  const state = feedback
                    ? opt === feedback.correctAnswer
                      ? 'correct'
                      : ''
                    : ''
                  return (
                    <button
                      key={`${question.q.id}-${idx}`}
                      type="button"
                      className={`option-btn ${state}`}
                      disabled={busy || feedback !== null}
                      onClick={() => handleAnswer(opt)}
                    >
                      <span className="option-key">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  )
                })}
              </div>
              {feedback && (
                <div className={`alert ${feedback.correct ? 'alert-info' : 'alert-error'}`} style={{ marginTop: 14 }}>
                  {feedback.correct ? 'Correct! Next question…' : `Not quite — ${feedback.correctAnswer || 'next question…'}`}
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '28px 0' }}>
              <p className="muted">
                {exhausted
                  ? 'You answered every question in the round! Waiting for the 90-second clock to finish…'
                  : 'Loading next question…'}
              </p>
            </div>
          )}
          {error && <div className="alert alert-error">{error}</div>}
        </div>
      )}
    </div>
  )
}
