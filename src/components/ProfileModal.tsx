import { useRef, useState } from 'react'
import {
  Camera,
  Check,
  Coins,
  Crown,
  Edit3,
  Flame,
  LogOut,
  ShieldCheck,
  Target,
  Upload,
  UserPlus,
  X,
} from 'lucide-react'
import { api, type SessionBundle } from '../lib/api'
import { AVATARS, renderAvatar } from './ChessPieces'

/** Resize uploaded avatar photo client-side to a crisp 240x240 JPEG data URL */
async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please pick an image file.')
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB.')

  const bitmap = await createImageBitmap(file)
  const size = 240
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not process image.')

  const minSide = Math.min(bitmap.width, bitmap.height)
  const sx = (bitmap.width - minSide) / 2
  const sy = (bitmap.height - minSide) / 2
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}

function getRankTier(elo: number): { label: string; tone: string } {
  if (elo >= 1700) return { label: 'Master', tone: 'master' }
  if (elo >= 1400) return { label: 'Tactician', tone: 'tactician' }
  if (elo >= 1150) return { label: 'Club', tone: 'club' }
  return { label: 'Rookie', tone: 'rookie' }
}

export function ProfileModal({
  session,
  onClose,
  onUpdateSession,
  onOpenAuth,
}: {
  session: SessionBundle
  onClose: () => void
  onUpdateSession: (next: SessionBundle) => void
  onOpenAuth: (mode: 'register' | 'login') => void
}) {
  const [tab, setTab] = useState<'overview' | 'edit'>('overview')
  const [name, setName] = useState(session.profile.display_name)
  const [avatarUrl, setAvatarUrl] = useState(session.profile.avatar_url)
  const [age, setAge] = useState(session.profile.age ? String(session.profile.age) : '')
  const [bio, setBio] = useState(session.profile.bio || '')
  const [saving, setSaving] = useState(false)
  const [savedFlash, setSavedFlash] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const accuracy = session.progress.total_answered
    ? Math.round((session.progress.total_correct / session.progress.total_answered) * 100)
    : 0
  const wins = session.progress.chess_wins
  const draws = session.progress.chess_draws
  const losses = session.progress.chess_losses
  const totalGames = wins + draws + losses
  const winPct = totalGames ? (wins / totalGames) * 100 : 0
  const drawPct = totalGames ? (draws / totalGames) * 100 : 0
  const lossPct = totalGames ? (losses / totalGames) * 100 : 0
  const triviaPct = Math.min(100, Math.round((session.progress.levels_completed / 10) * 100))
  const tier = getRankTier(session.progress.chess_elo)

  const enterEdit = () => {
    setName(session.profile.display_name)
    setAvatarUrl(session.profile.avatar_url)
    setAge(session.profile.age ? String(session.profile.age) : '')
    setBio(session.profile.bio || '')
    setError(null)
    setSavedFlash(false)
    setTab('edit')
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const updated = await api.updateProfile({
        display_name: name.trim(),
        avatar_url: avatarUrl,
        age: age.trim() ? Number(age) : null,
        bio: bio.trim(),
      })
      onUpdateSession(updated)
      setSavedFlash(true)
      setTab('overview')
      window.setTimeout(() => setSavedFlash(false), 2400)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = async () => {
    setSaving(true)
    try {
      const guest = await api.logout()
      onUpdateSession(guest)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const handleUpload = async (file: File | null) => {
    if (!file) return
    setError(null)
    try {
      const dataUrl = await compressAvatarFile(file)
      setAvatarUrl(dataUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.')
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div
        className="modal-card profile-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Player Profile"
      >
        {/* Full-bleed Hero Cover */}
        <div className="profile-cover">
          <button
            type="button"
            className="profile-close-btn"
            onClick={onClose}
            aria-label="Close profile"
          >
            <X size={16} />
          </button>
          <span className={`profile-rank-pill tier-${tier.tone}`}>
            <Crown size={12} />
            {tier.label}
          </span>
        </div>

        <div className="profile-scroll-body">
          {/* Overlapping Avatar & Identity Header */}
          <div className="profile-identity-row">
            <div className="profile-hero-avatar-wrap">
              <div className="avatar-circle profile-hero-avatar">
                {renderAvatar(tab === 'edit' ? avatarUrl : session.profile.avatar_url)}
              </div>
              <span className="profile-online-dot" aria-hidden="true" />
              <button
                type="button"
                className="profile-avatar-cam"
                onClick={enterEdit}
                title="Change avatar"
                aria-label="Change avatar"
              >
                <Camera size={13} />
              </button>
            </div>

            <div className="profile-identity-meta">
              <div className="profile-name-row">
                <h2 className="profile-display-name">{session.profile.display_name}</h2>
                {!session.user.is_guest && (
                  <span className="profile-verified-badge" title="Registered player">
                    <ShieldCheck size={14} />
                  </span>
                )}
              </div>
              <div className="profile-sub-row">
                {session.user.is_guest ? (
                  <span className="profile-callsign-badge">Guest Callsign</span>
                ) : (
                  <span className="profile-email-text">{session.user.email}</span>
                )}
                {session.profile.age ? (
                  <span className="profile-age-dot">· {session.profile.age} yrs</span>
                ) : null}
              </div>
            </div>
          </div>

          {session.profile.bio && tab === 'overview' && (
            <p className="profile-bio-text">{session.profile.bio}</p>
          )}

          {savedFlash && (
            <div className="profile-saved-toast">
              <Check size={13} /> Profile updated
            </div>
          )}

          {/* Segmented Tab Switch */}
          <div className="profile-seg-tabs" role="tablist" aria-label="Profile sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'overview'}
              className={`profile-seg-tab ${tab === 'overview' ? 'active' : ''}`}
              onClick={() => {
                setError(null)
                setTab('overview')
              }}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'edit'}
              className={`profile-seg-tab ${tab === 'edit' ? 'active' : ''}`}
              onClick={enterEdit}
            >
              Edit Profile
            </button>
          </div>

          {tab === 'overview' ? (
            <div className="profile-tab-pane">
              {/* Guest Upgrade Callout */}
              {session.user.is_guest && (
                <div className="profile-claim-banner">
                  <div>
                    <strong>Save your identity</strong>
                    <p>Keep your ELO, coins, and custom handle synced across every device.</p>
                  </div>
                  <div className="profile-claim-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenAuth('register')}
                    >
                      <UserPlus size={14} /> Create Account
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onOpenAuth('login')}
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              )}

              {/* 2×2 Rich Stat Grid */}
              <div className="profile-stat-grid">
                <div className="profile-stat-card">
                  <div className="profile-stat-head">
                    <Crown size={14} />
                    <span>Chess Rating</span>
                  </div>
                  <strong className="profile-stat-val accent-brass">
                    {session.progress.chess_elo}
                  </strong>
                  <small className="profile-stat-sub">
                    {wins}W · {draws}D · {losses}L
                  </small>
                  <div className="profile-wdl-bar" aria-hidden="true">
                    {totalGames > 0 ? (
                      <>
                        <span className="seg-w" style={{ width: `${winPct}%` }} />
                        <span className="seg-d" style={{ width: `${drawPct}%` }} />
                        <span className="seg-l" style={{ width: `${lossPct}%` }} />
                      </>
                    ) : (
                      <span className="seg-empty" style={{ width: '100%' }} />
                    )}
                  </div>
                </div>

                <div className="profile-stat-card">
                  <div className="profile-stat-head">
                    <Flame size={14} />
                    <span>Trivia Mastery</span>
                  </div>
                  <strong className="profile-stat-val">
                    {session.progress.levels_completed}
                    <span className="profile-stat-denom">/10</span>
                  </strong>
                  <small className="profile-stat-sub">{triviaPct}% completed</small>
                  <div className="profile-progress-track" aria-hidden="true">
                    <span className="profile-progress-fill" style={{ width: `${triviaPct}%` }} />
                  </div>
                </div>

                <div className="profile-stat-card">
                  <div className="profile-stat-head">
                    <Target size={14} />
                    <span>Accuracy</span>
                  </div>
                  <strong className="profile-stat-val">{accuracy}%</strong>
                  <small className="profile-stat-sub">
                    {session.progress.total_correct}/{session.progress.total_answered} correct
                  </small>
                </div>

                <div className="profile-stat-card">
                  <div className="profile-stat-head">
                    <Coins size={14} />
                    <span>Coin Vault</span>
                  </div>
                  <strong className="profile-stat-val accent-brass">
                    {session.progress.coins.toLocaleString()}
                  </strong>
                  <small className="profile-stat-sub">Arena balance</small>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="profile-footer-row">
                <button type="button" className="btn btn-secondary" onClick={enterEdit}>
                  <Edit3 size={14} /> Edit Profile
                </button>
                {!session.user.is_guest && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={saving}
                    onClick={handleLogout}
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form className="profile-tab-pane" onSubmit={handleSave}>
              {/* Avatar Studio */}
              <div className="profile-avatar-studio">
                <div className="avatar-circle profile-edit-preview">{renderAvatar(avatarUrl)}</div>
                <div style={{ minWidth: 0 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileRef.current?.click()}
                  >
                    <Upload size={13} /> Upload Photo
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    onChange={e => void handleUpload(e.target.files?.[0] ?? null)}
                  />
                  <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>
                    Square JPG, PNG, or WebP — or choose a portrait below.
                  </p>
                </div>
              </div>

              <div className="profile-preset-grid">
                {AVATARS.map(a => (
                  <button
                    key={a.id}
                    type="button"
                    className={`profile-preset-btn ${avatarUrl === `bust:${a.id}` ? 'selected' : ''}`}
                    onClick={() => setAvatarUrl(`bust:${a.id}`)}
                  >
                    <span className="avatar-circle profile-preset-circle">
                      {renderAvatar(`bust:${a.id}`)}
                    </span>
                    <small>{a.label}</small>
                  </button>
                ))}
              </div>

              <div className="field">
                <label htmlFor="prof-name">Display name</label>
                <input
                  id="prof-name"
                  className="input"
                  required
                  minLength={2}
                  maxLength={24}
                  placeholder="Your player handle"
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="prof-age">Age (optional)</label>
                <input
                  id="prof-age"
                  className="input"
                  type="number"
                  min={13}
                  max={100}
                  placeholder="13–100"
                  value={age}
                  onChange={e => setAge(e.target.value)}
                />
              </div>

              <div className="field" style={{ marginBottom: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="prof-bio" style={{ marginBottom: 0 }}>
                    Bio (optional)
                  </label>
                  <span className="profile-char-count">{bio.length}/140</span>
                </div>
                <textarea
                  id="prof-bio"
                  className="input"
                  rows={2}
                  maxLength={140}
                  placeholder="Tell challengers what you play"
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                />
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <div className="profile-footer-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setError(null)
                    setTab('overview')
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
