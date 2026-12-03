import { useEffect, useRef, useState } from 'react'
import {
  createFriendChallenge,
  joinFriendChallenge,
  getFriendChallenge,
  startFriendChallenge,
  getFriendQuestion,
  getNextFriendPosition,
  submitFriendAnswer,
  finishFriendChallenge,
  getPlayerProgress,
  ensurePlayerSession,
  type FriendChallenge as Challenge,
} from './lib/game'

type FriendQuestion = { id: string; prompt: string; options: string[]; category: string; position: number }
type FriendResult = { creator_score: number; opponent_score: number; winner_id: string | null; you_won: boolean; tie: boolean }
const FRIEND_DURATION = 90

export default function FriendChallenge({
  isDark, onClose, onCoinsChange,
}: {
  isDark: boolean
  onClose: () => void
  onCoinsChange: (coins: number) => void
}) {
  const [playerId, setPlayerId] = useState('')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [view, setView] = useState<'entry' | 'create' | 'join'>('entry')
  const [inviteCode, setInviteCode] = useState('')
  const [question, setQuestion] = useState<FriendQuestion | null>(null)
  const [answered, setAnswered] = useState<boolean | null>(null)
  const [score, setScore] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(FRIEND_DURATION)
  const [result, setResult] = useState<FriendResult | null>(null)
  const [exhausted, setExhausted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const finishing = useRef(false)
  const loadingQuestion = useRef(false)
  const started = useRef<string | null>(null)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const storageKey = (id: string) => 'trivia9ja.friendChallenge:' + id

  useEffect(() => {
    let disposed = false
    ;(async () => {
      try {
        const session = await ensurePlayerSession()
        if (disposed) return
        const id = session.user.id
        setPlayerId(id)
        const previous = localStorage.getItem(storageKey(id))
        if (previous) {
          const saved = await getFriendChallenge(previous)
          if (disposed) return
          if (saved) setChallenge(saved)
          else localStorage.removeItem(storageKey(id))
        }
      } catch (e) {
        if (!disposed) setError(e instanceof Error ? e.message : 'Could not load your challenge.')
      } finally {
        if (!disposed) setLoading(false)
      }
    })()
    return () => {
      disposed = true
      if (advanceTimer.current) clearTimeout(advanceTimer.current)
    }
  }, [])

  const remember = (next: Challenge) => {
    setChallenge(next)
    if (playerId) localStorage.setItem(storageKey(playerId), next.id)
  }

  const create = async () => {
    if (busy) return
    setBusy(true); setError(null)
    try {
      const response = await createFriendChallenge('en')
      const next = await getFriendChallenge(response.challenge.id)
      if (!next) throw new Error('Challenge created but could not be loaded.')
      remember(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create a challenge.')
    } finally { setBusy(false) }
  }

  const join = async () => {
    if (busy || inviteCode.trim().length < 6) return
    setBusy(true); setError(null)
    try {
      const response = await joinFriendChallenge(inviteCode.trim())
      const next = await getFriendChallenge(response.challenge.id)
      if (!next) throw new Error('Challenge joined but could not be loaded.')
      remember(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join this challenge.')
    } finally { setBusy(false) }
  }

  const begin = async () => {
    if (!challenge || challenge.status !== 'ready' || busy) return
    setBusy(true); setError(null)
    try {
      const response = await startFriendChallenge(challenge.id)
      const next = await getFriendChallenge(response.challenge.id)
      if (!next) throw new Error('Could not load the started challenge.')
      remember(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the match.')
    } finally { setBusy(false) }
  }

  const finish = async (challengeId: string) => {
    if (finishing.current) return
    finishing.current = true
    try {
      const completed = await finishFriendChallenge(challengeId)
      setResult({
        creator_score: completed.creator_score,
        opponent_score: completed.opponent_score,
        winner_id: completed.winner_id,
        you_won: completed.you_won,
        tie: completed.tie,
      })
      setChallenge(current => current ? {
        ...current, status: 'completed',
        creator_score: completed.creator_score,
        opponent_score: completed.opponent_score, winner_id: completed.winner_id,
      } : current)
      const progress = await getPlayerProgress()
      onCoinsChange(progress.coins)
    } catch (e) {
      finishing.current = false
      const message = e instanceof Error ? e.message : 'Could not finish the match.'
      if (!/still active/i.test(message)) setError(message)
    }
  }

  const loadQuestion = async (challengeId: string, position: number) => {
    if (loadingQuestion.current) return
    loadingQuestion.current = true
    setError(null)
    try {
      const response = await getFriendQuestion(challengeId, position)
      const q = response.question
      if (!Array.isArray(q.options) || q.options.length < 2) throw new Error('Question format is invalid.')
      setQuestion({
        id: q.id, position, prompt: q.prompt,
        options: q.options.map(String),
        category: String(q.metadata?.category ?? q.question_type ?? 'Trivia'),
      })
      setAnswered(null)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not load the question.'
      setQuestion(null)
      if (/no more questions/i.test(message)) setExhausted(true)
      else if (/expired/i.test(message)) await finish(challengeId)
      else setError(message)
    } finally { loadingQuestion.current = false }
  }

  useEffect(() => {
    if (!challenge || challenge.status === 'completed') return
    let active = true
    let polling = false
    const interval = window.setInterval(async () => {
      if (polling || !active) return
      polling = true
      try {
        const fresh = await getFriendChallenge(challenge.id)
        if (active && fresh) setChallenge(fresh)
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : 'Could not refresh the match.')
      } finally { polling = false }
    }, 2000)
    return () => { active = false; window.clearInterval(interval) }
  }, [challenge?.id, challenge?.status])

  useEffect(() => {
    if (!challenge || challenge.status !== 'active' || started.current === challenge.id) return
    started.current = challenge.id
    ;(async () => {
      try {
        const next = await getNextFriendPosition(challenge.id)
        const fresh = await getFriendChallenge(challenge.id)
        if (fresh) setChallenge(fresh)
        if (fresh?.expires_at && Date.now() >= Date.parse(fresh.expires_at)) {
          await finish(challenge.id)
          return
        }
        setScore(playerId === challenge.creator_id ? challenge.creator_score : challenge.opponent_score)
        await loadQuestion(challenge.id, next)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not resume the match.')
      }
    })()
  }, [challenge?.id, challenge?.status, playerId])

  useEffect(() => {
    if (!challenge || challenge.status !== 'active' || !challenge.expires_at) return
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((Date.parse(challenge.expires_at!) - Date.now()) / 1000))
      setSecondsLeft(seconds)
      if (seconds <= 0) void finish(challenge.id)
    }
    tick()
    const interval = window.setInterval(tick, 500)
    return () => window.clearInterval(interval)
  }, [challenge?.id, challenge?.status, challenge?.expires_at])

  const answer = async (value: string) => {
    if (!challenge || !question || busy || answered !== null || secondsLeft <= 0) return
    setBusy(true); setError(null)
    try {
      const response = await submitFriendAnswer(challenge.id, question.position, value)
      setAnswered(response.correct)
      setScore(response.score)
      advanceTimer.current = setTimeout(() => {
        setQuestion(null)
        setAnswered(null)
        setBusy(false)
        if (Date.now() >= Date.parse(challenge.expires_at ?? '')) {
          void finish(challenge.id)
        } else {
          void loadQuestion(challenge.id, question.position + 1)
        }
      }, 500)
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not submit your answer.'
      setError(message)
      setBusy(false)
      if (/expired/i.test(message)) void finish(challenge.id)
    }
  }

  const reset = () => {
    if (playerId) localStorage.removeItem(storageKey(playerId))
    if (advanceTimer.current) clearTimeout(advanceTimer.current)
    started.current = null
    finishing.current = false
    loadingQuestion.current = false
    setChallenge(null); setQuestion(null); setResult(null)
    setError(null); setExhausted(false); setScore(0); setAnswered(null)
    setInviteCode(''); setView('entry')
  }

  const share = async () => {
    if (!challenge?.invite_code) return
    try {
      await navigator.clipboard.writeText(challenge.invite_code)
      setCopied(true)
    } catch {
      setError('Select the invite code and copy it manually.')
    }
  }

  const youAreHost = challenge?.creator_id === playerId
  const completed = challenge?.status === 'completed'
  const hostScore = result?.creator_score ?? challenge?.creator_score ?? 0
  const guestScore = result?.opponent_score ?? challenge?.opponent_score ?? 0
  const didWin = (result?.winner_id ?? challenge?.winner_id) === playerId
  const draw = completed && !(result?.winner_id ?? challenge?.winner_id)

  return <div className={'game-overlay friend-arena ' + (isDark ? 'dark' : 'light')}>
    <section className="game-modal friend-game-modal">
      <div className="friend-game-header">
        <button className="friend-icon-button" onClick={onClose} aria-label="Close friend challenge">×</button>
        <span>TRIVIA <b>9JA</b></span>
        <span className="friend-game-tag">PRIVATE MATCH</span>
      </div>

      {loading ? <div className="friend-game-content"><h2>Loading your match…</h2></div> :
      !challenge ? <div className="friend-game-content">
        <span className="friend-kicker">PLAY WITH A FRIEND</span>
        <h2>A friendly rivalry.</h2>
        <p>Two players. Ninety seconds. The highest score wins.</p>
        {view === 'entry' ? <div className="friend-game-actions">
          <button className="friend-main-button" onClick={() => setView('create')}>Create a match <span>→</span></button>
          <button className="friend-alt-button" onClick={() => setView('join')}>Join with a code</button>
        </div> : <>
          {view === 'create' ? <>
            <label className="friend-field-label">Language</label>
            <div className="friend-language">English <small>Other languages are awaiting content review</small></div>
            <button className="friend-main-button" disabled={busy} onClick={create}>{busy ? 'Creating…' : 'Create private match'} <span>→</span></button>
          </> : <>
            <label htmlFor="friend-code" className="friend-field-label">Invite code</label>
            <input id="friend-code" className="friend-code-input" maxLength={10} value={inviteCode} onChange={e => setInviteCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())} placeholder="Enter the code" />
            <button className="friend-main-button" disabled={busy || inviteCode.trim().length < 6} onClick={join}>{busy ? 'Joining…' : 'Join match'} <span>→</span></button>
          </>}
          <button className="friend-minor-button" onClick={() => setView('entry')}>Back to choices</button>
        </>}
      </div> : completed ? <div className="friend-game-content">
        <span className="friend-kicker">MATCH COMPLETE</span>
        <h2>{draw ? 'It’s a draw.' : didWin ? 'You won.' : 'Good game.'}</h2>
        <p>The challenge has ended. Here are the final scores.</p>
        <div className="friend-scoreboard"><div><small>{youAreHost ? 'YOU' : 'HOST'}</small><b>{hostScore}</b></div><span>:</span><div><small>{youAreHost ? 'FRIEND' : 'YOU'}</small><b>{guestScore}</b></div></div>
        <button className="friend-main-button" onClick={reset}>New match <span>→</span></button>
        <button className="friend-minor-button" onClick={onClose}>Back to arena</button>
      </div> : challenge.status === 'waiting' || challenge.status === 'ready' ? <div className="friend-game-content">
        <span className="friend-kicker">{challenge.status === 'waiting' ? 'WAITING FOR PLAYER' : 'MATCH READY'}</span>
        <h2>{challenge.status === 'waiting' ? 'Invite your friend.' : youAreHost ? 'Ready to begin?' : 'Your friend is here.'}</h2>
        <p>{challenge.status === 'waiting' ? 'Send this code to the player you want to challenge.' : youAreHost ? 'Your opponent has joined. Start the countdown when you’re ready.' : 'Waiting for the host to start the match. This screen updates automatically.'}</p>
        {challenge.invite_code && <div className="friend-invite"><span>{challenge.invite_code}</span><button onClick={share}>{copied ? 'Copied' : 'Copy'}</button></div>}
        {challenge.status === 'ready' && youAreHost
          ? <button className="friend-main-button" disabled={busy} onClick={begin}>{busy ? 'Starting…' : 'Start match'} <span>→</span></button>
          : <div className="friend-waiting"><span /> {challenge.status === 'waiting' ? 'Checking for your friend…' : 'Waiting for the host…'}</div>}
        <button className="friend-minor-button" onClick={onClose}>Leave lobby</button>
      </div> : <div className="friend-game-content">
        <div className="friend-play-meta"><span>YOUR SCORE <b>{score}</b></span><span className={secondsLeft <= 15 ? 'friend-time-urgent' : ''}>TIME <b>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</b></span></div>
        {question && secondsLeft > 0 ? <>
          <span className="friend-kicker">QUESTION {question.position} · {question.category.toUpperCase()}</span>
          <h2 className="friend-question">{question.prompt}</h2>
          <div className="friend-options">{question.options.map((option, index) =>
            <button key={index} disabled={busy || answered !== null} onClick={() => answer(option)}><b>{String.fromCharCode(65 + index)}</b>{option}</button>
          )}</div>
          {answered !== null && <p className={'friend-answer-note ' + (answered ? 'correct' : 'incorrect')}>{answered ? 'Correct!' : 'Not quite.'}</p>}
        </> : <div className="friend-waiting"><span /> {exhausted ? 'You answered every available question. Waiting for the clock…' : 'Preparing your next question…'}</div>}
      </div>}

      {error && <p className="friend-game-error" role="alert">{error}</p>}
    </section>
  </div>
}
