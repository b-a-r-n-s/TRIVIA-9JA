import { useRef, useState } from 'react'
import { Edit3, LogOut, Upload, UserPlus, X } from 'lucide-react'
import { api, type SessionBundle } from '../lib/api'
import { AVATARS, renderAvatar } from './ChessPieces'

/** Resize uploaded avatar photo client-side to a crisp 200x200 WebP/JPEG data URL */
async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please pick an image file.')
  if (file.size > 5 * 1024 * 1024) throw new Error('Image must be under 5 MB.')

  const bitmap = await createImageBitmap(file)
  const size = 200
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
  return canvas.toDataURL('image/jpeg', 0.84)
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
  const [editing, setEditing] = useState(false)
  // Draft state — cancelling never mutates the live profile!
  const [name, setName] = useState(session.profile.display_name)
  const [avatarUrl, setAvatarUrl] = useState(session.profile.avatar_url)
  const [age, setAge] = useState(session.profile.age ? String(session.profile.age) : '')
  const [bio, setBio] = useState(session.profile.bio || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const accuracy = session.progress.total_answered
    ? Math.round((session.progress.total_correct / session.progress.total_answered) * 100)
    : 0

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
      setEditing(false)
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
      <div className="modal-card" role="dialog" aria-modal="true" aria-label="Player Profile">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>

        {!editing ? (
          <div>
            <span className="eyebrow">PLAYER PROFILE</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 14 }}>
              <div className="avatar-circle lg">{renderAvatar(session.profile.avatar_url)}</div>
              <div style={{ minWidth: 0 }}>
                <h2 className="h3-card">{session.profile.display_name}</h2>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>
                  {session.user.is_guest ? 'Guest Session' : session.user.email}
                  {session.profile.age ? ` · ${session.profile.age} yrs` : ''}
                </div>
                {session.profile.bio && (
                  <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>{session.profile.bio}</p>
                )}
              </div>
            </div>

            <div className="result-metrics" style={{ marginTop: 20 }}>
              <div>
                <b>{session.progress.levels_completed}/10</b>
                <span>TRIVIA LEVELS</span>
              </div>
              <div>
                <b>{accuracy}%</b>
                <span>ACCURACY</span>
              </div>
              <div>
                <b style={{ color: 'var(--brass-hi)' }}>{session.progress.chess_elo}</b>
                <span>CHESS ELO</span>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary btn-block"
                onClick={() => {
                  setName(session.profile.display_name)
                  setAvatarUrl(session.profile.avatar_url)
                  setAge(session.profile.age ? String(session.profile.age) : '')
                  setBio(session.profile.bio || '')
                  setError(null)
                  setEditing(true)
                }}
              >
                <Edit3 size={15} /> Edit Profile &amp; Avatar
              </button>

              {session.user.is_guest ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('register')}>
                    <UserPlus size={15} /> Save Account
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => onOpenAuth('login')}>
                    Sign In
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-danger btn-block" disabled={saving} onClick={handleLogout}>
                  <LogOut size={15} /> Sign Out
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave}>
            <span className="eyebrow">EDIT PROFILE</span>
            <h2 className="h3-card" style={{ marginTop: 4, marginBottom: 16 }}>
              Customize your identity
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 12 }}>
              <div className="avatar-circle lg">{renderAvatar(avatarUrl)}</div>
              <div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                  <Upload size={14} /> Upload Photo
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={e => void handleUpload(e.target.files?.[0] ?? null)}
                />
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Or pick an emblem below:
                </div>
              </div>
            </div>

            <div className="avatar-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {AVATARS.map(a => (
                <button
                  key={a.id}
                  type="button"
                  className={`avatar-opt ${avatarUrl === `bust:${a.id}` ? 'selected' : ''}`}
                  onClick={() => setAvatarUrl(`bust:${a.id}`)}
                >
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      margin: '0 auto',
                      display: 'grid',
                      placeItems: 'center',
                      overflow: 'hidden',
                    }}
                  >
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

            <div className="field" style={{ marginBottom: 10 }}>
              <label htmlFor="prof-bio">Bio (optional)</label>
              <textarea
                id="prof-bio"
                className="input"
                rows={2}
                maxLength={140}
                placeholder="A little about you"
                value={bio}
                onChange={e => setBio(e.target.value)}
              />
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button type="submit" className="btn btn-primary" disabled={saving} style={{ flex: 1 }}>
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
