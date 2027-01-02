import { useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { api, type SessionBundle } from '../lib/api'

export function AuthModal({
  initialMode = 'register',
  currentName,
  isGuest = false,
  onClose,
  onAuthenticated,
}: {
  initialMode?: 'register' | 'login'
  currentName?: string
  isGuest?: boolean
  onClose: () => void
  onAuthenticated: (bundle: SessionBundle) => void
}) {
  const [mode, setMode] = useState<'register' | 'login' | 'reset'>(initialMode)
  const [displayName, setDisplayName] = useState(
    !isGuest && currentName ? currentName : '',
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [resetRequested, setResetRequested] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'register') {
        const bundle = await api.register({ email, password, display_name: displayName })
        onAuthenticated(bundle)
      } else if (mode === 'login') {
        const bundle = await api.login({ email, password })
        onAuthenticated(bundle)
      } else if (!resetRequested) {
        const res = await api.requestPasswordReset(email)
        setResetRequested(true)
        setInfo(res.dev_code ? `${res.message} (Local dev code: ${res.dev_code})` : res.message)
      } else {
        const bundle = await api.confirmPasswordReset({ email, code: resetCode, password })
        onAuthenticated(bundle)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Player account">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>

        <span className="eyebrow">TRIVIA 9JA ACCOUNT</span>
        <h2 className="h2-section" style={{ marginTop: 6 }}>
          {mode === 'register'
            ? 'Save your progress.'
            : mode === 'login'
              ? 'Welcome back.'
              : 'Reset password.'}
        </h2>
        <p className="muted" style={{ margin: '6px 0 20px', fontSize: 14 }}>
          {mode === 'register'
            ? 'Your current coins, trivia levels, and Chess ELO stay linked to your new account.'
            : mode === 'login'
              ? 'Sign in to continue with your saved record across devices.'
              : 'Enter your account email to receive a 6-digit recovery code.'}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-display-name">Display name</label>
              <input
                id="auth-display-name"
                className="input"
                required
                minLength={2}
                maxLength={24}
                placeholder="How players know you"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
            />
          </div>

          {mode === 'reset' && resetRequested && (
            <div className="field">
              <label htmlFor="auth-reset-code">6-digit recovery code</label>
              <input
                id="auth-reset-code"
                className="input"
                required
                maxLength={8}
                placeholder="000000"
                value={resetCode}
                onChange={e => setResetCode(e.target.value.replace(/\D/g, ''))}
                style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.2em' }}
              />
            </div>
          )}

          {(mode !== 'reset' || resetRequested) && (
            <div className="field">
              <label htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
              <input
                id="auth-password"
                className="input"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
          )}

          {info && <div className="alert alert-info">{info}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy} style={{ marginTop: 8 }}>
            {busy
              ? 'Please wait…'
              : mode === 'register'
                ? 'Create Account'
                : mode === 'login'
                  ? 'Sign In'
                  : resetRequested
                    ? 'Set New Password'
                    : 'Request Recovery Code'}
            <ArrowRight size={15} />
          </button>
        </form>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
          {mode === 'register' ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('login'); setError(null) }}>
              Already have an account? Sign in
            </button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('register'); setError(null); setResetRequested(false) }}>
              Create a new account
            </button>
          )}
          {mode === 'login' && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMode('reset'); setError(null); setResetRequested(false) }}>
              Forgot password?
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
