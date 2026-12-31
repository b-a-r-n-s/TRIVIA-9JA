import { useCallback, useEffect, useState } from 'react'
import { Brain, Compass, Crown, Moon, Sun, Trophy, Volume2, VolumeX } from 'lucide-react'
import { api, type ActivePlayer, type SessionBundle, type TriviaMode } from './lib/api'
import { isSoundEnabled, setSoundEnabled, sfx } from './lib/sound'
import { ArenaHome } from './components/ArenaHome'
import { TriviaHub } from './components/TriviaHub'
import { TriviaGame } from './components/TriviaGame'
import { FriendTrivia } from './components/FriendTrivia'
import { ChessArena } from './components/ChessArena'
import { RankingsView } from './components/RankingsView'
import { AuthModal } from './components/AuthModal'
import { ProfileModal } from './components/ProfileModal'
import { renderAvatar } from './components/ChessPieces'

type NavSection = 'arena' | 'trivia' | 'chess' | 'rankings'
type ActiveTriviaView =
  | { kind: 'hub' }
  | { kind: 'play'; mode: TriviaMode; level: number | null }
  | { kind: 'friend'; inviteCode?: string | null }

export default function App() {
  const [session, setSession] = useState<SessionBundle | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    (localStorage.getItem('trivia9ja.theme') as 'dark' | 'light') || 'dark',
  )
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [section, setSection] = useState<NavSection>('arena')
  const [triviaView, setTriviaView] = useState<ActiveTriviaView>({ kind: 'hub' })
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([])

  // Chess deep-link / quick launch props
  const [chessInviteCode, setChessInviteCode] = useState<string | null>(null)
  const [chessTargetUser, setChessTargetUser] = useState<string | null>(null)
  const [chessQuickMatch, setChessQuickMatch] = useState(false)

  // Modals
  const [showProfile, setShowProfile] = useState(false)
  const [authModal, setAuthModal] = useState<'register' | 'login' | null>(null)

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.me()
      setSession(data)
      if (data.profile.theme === 'dark' || data.profile.theme === 'light') {
        setTheme(data.profile.theme)
      }
      setBootError(null)
    } catch (e) {
      setBootError(e instanceof Error ? e.message : 'Could not connect to TRIVIA 9JA server.')
    }
  }, [])

  // Initial bootstrap + check URL deep links (?chess=CODE or ?trivia=CODE)
  useEffect(() => {
    void refreshSession()
    const params = new URLSearchParams(window.location.search)
    const chessCode = params.get('chess')
    const triviaCode = params.get('trivia')
    if (chessCode) {
      setSection('chess')
      setChessInviteCode(chessCode.toUpperCase())
      window.history.replaceState({}, '', window.location.pathname)
    } else if (triviaCode) {
      setSection('trivia')
      setTriviaView({ kind: 'friend', inviteCode: triviaCode.toUpperCase() })
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [refreshSession])

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('trivia9ja.theme', theme)
  }, [theme])

  // Presence heartbeat & active players count (every 20s)
  useEffect(() => {
    if (!session) return
    let active = true
    const syncPresence = async () => {
      try {
        await api.heartbeat('online')
        const res = await api.activePlayers()
        if (active) setActivePlayers(res.players)
      } catch {}
    }
    void syncPresence()
    const id = window.setInterval(syncPresence, 20_000)
    return () => {
      active = false
      window.clearInterval(id)
    }
  }, [session?.user.id])

  const updateCoins = useCallback((coins: number) => {
    setSession(prev => (prev ? { ...prev, progress: { ...prev.progress, coins } } : prev))
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    sfx.click()
    if (session) {
      void api.updateProfile({ theme: next }).catch(() => {})
    }
  }

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
    if (next) sfx.click()
  }

  const openSection = (next: NavSection) => {
    sfx.click()
    setSection(next)
    if (next === 'trivia') setTriviaView({ kind: 'hub' })
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }

  if (bootError && !session) {
    return (
      <div className="studio-shell">
        <main className="studio-main" style={{ display: 'grid', placeItems: 'center' }}>
          <div className="panel result-card">
            <span className="eyebrow">CONNECTION ISSUE</span>
            <h1 className="h2-section" style={{ marginTop: 8 }}>
              TRIVIA 9JA could not reach the database.
            </h1>
            <div className="alert alert-error">{bootError}</div>
            <p className="muted" style={{ fontSize: 14, marginBottom: 18 }}>
              Ensure <code>DATABASE_URL</code> is configured for your Neon PostgreSQL project.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => void refreshSession()}>
              Retry Connection
            </button>
          </div>
        </main>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="studio-shell">
        <main className="studio-main" style={{ display: 'grid', placeItems: 'center' }}>
          <div className="panel result-card">
            <span className="eyebrow">TRIVIA 9JA STUDIO</span>
            <h1 className="h2-section" style={{ marginTop: 8 }}>
              Entering the Arena…
            </h1>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div className="studio-shell">
      {/* Persistent Top Studio Header */}
      <header className="studio-header">
        <div className="studio-header-inner">
          <button type="button" className="brand-mark" onClick={() => openSection('arena')}>
            <span className="brand-emblem" aria-hidden="true">
              9J
            </span>
            <span className="brand-text">
              TRIVIA <em>9JA</em>
            </span>
          </button>

          <nav className="studio-nav" aria-label="Main navigation">
            <button
              type="button"
              className={`nav-tab ${section === 'arena' ? 'active' : ''}`}
              onClick={() => openSection('arena')}
            >
              <Compass size={15} /> Arena
            </button>
            <button
              type="button"
              className={`nav-tab ${section === 'trivia' ? 'active' : ''}`}
              onClick={() => openSection('trivia')}
            >
              <Brain size={15} /> Trivia
            </button>
            <button
              type="button"
              className={`nav-tab ${section === 'chess' ? 'active' : ''}`}
              onClick={() => openSection('chess')}
            >
              <Crown size={15} /> Chess
              {activePlayers.length > 0 && <span className="nav-badge">{activePlayers.length}</span>}
            </button>
            <button
              type="button"
              className={`nav-tab ${section === 'rankings' ? 'active' : ''}`}
              onClick={() => openSection('rankings')}
            >
              <Trophy size={15} /> Rankings
            </button>
          </nav>

          <div className="header-utils">
            <div className="coin-pill" title="Your Trivia & Chess coins">
              <span className="coin-dot" aria-hidden="true" />
              {session.progress.coins}
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleSound}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
              title={soundOn ? 'Sound ON' : 'Sound OFF'}
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle dark and light theme"
              title={theme === 'dark' ? 'Switch to Ivory Daylight' : 'Switch to Forest Dark'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button type="button" className="profile-chip" onClick={() => setShowProfile(true)}>
              <span className="avatar-circle">{renderAvatar(session.profile.avatar_url)}</span>
              <span className="profile-chip-name">{session.profile.display_name}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="studio-main">
        {section === 'arena' && (
          <ArenaHome
            session={session}
            activePlayers={activePlayers}
            onGoTrivia={() => openSection('trivia')}
            onStartSolo={() => {
              setSection('trivia')
              setTriviaView({ kind: 'play', mode: 'solo', level: Math.min(session.progress.current_level, 10) })
            }}
            onStartCommunity={() => {
              setSection('trivia')
              setTriviaView({ kind: 'play', mode: 'community', level: null })
            }}
            onStartFriendTrivia={() => {
              setSection('trivia')
              setTriviaView({ kind: 'friend' })
            }}
            onGoChess={() => openSection('chess')}
            onQuickMatchChess={() => {
              setSection('chess')
              setChessQuickMatch(true)
            }}
            onChallengePlayer={uid => {
              setSection('chess')
              setChessTargetUser(uid)
            }}
            onGoRankings={() => openSection('rankings')}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'hub' && (
          <TriviaHub
            session={session}
            onPlaySoloLevel={lvl => setTriviaView({ kind: 'play', mode: 'solo', level: lvl })}
            onPlayCommunity={() => setTriviaView({ kind: 'play', mode: 'community', level: null })}
            onPlayFriend={() => setTriviaView({ kind: 'friend' })}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'play' && (
          <TriviaGame
            mode={triviaView.mode}
            level={triviaView.level}
            initialCoins={session.progress.coins}
            isGuest={session.user.is_guest}
            onCoinsChange={updateCoins}
            onSessionRefresh={() => void refreshSession()}
            onPromptSaveAccount={() => setAuthModal('register')}
            onExit={() => {
              setTriviaView({ kind: 'hub' })
              void refreshSession()
            }}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'friend' && (
          <FriendTrivia
            userId={session.user.id}
            initialCode={triviaView.inviteCode}
            onCoinsChange={updateCoins}
            onExit={() => {
              setTriviaView({ kind: 'hub' })
              void refreshSession()
            }}
          />
        )}

        {section === 'chess' && (
          <ChessArena
            session={session}
            initialInviteCode={chessInviteCode}
            initialTargetUserId={chessTargetUser}
            autoQuickMatch={chessQuickMatch}
            onClearAutoActions={() => {
              setChessInviteCode(null)
              setChessTargetUser(null)
              setChessQuickMatch(false)
            }}
            onCoinsChange={updateCoins}
            onSessionRefresh={() => void refreshSession()}
          />
        )}

        {section === 'rankings' && (
          <RankingsView
            currentUserId={session.user.id}
            onStartCommunity={() => {
              setSection('trivia')
              setTriviaView({ kind: 'play', mode: 'community', level: null })
            }}
            onStartChess={() => openSection('chess')}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${section === 'arena' ? 'active' : ''}`}
          onClick={() => openSection('arena')}
        >
          <Compass size={18} />
          <span>Arena</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${section === 'trivia' ? 'active' : ''}`}
          onClick={() => openSection('trivia')}
        >
          <Brain size={18} />
          <span>Trivia</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${section === 'chess' ? 'active' : ''}`}
          onClick={() => openSection('chess')}
        >
          <Crown size={18} />
          <span>Chess</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${section === 'rankings' ? 'active' : ''}`}
          onClick={() => openSection('rankings')}
        >
          <Trophy size={18} />
          <span>Rankings</span>
        </button>
      </nav>

      {/* Profile Modal */}
      {showProfile && (
        <ProfileModal
          session={session}
          onClose={() => setShowProfile(false)}
          onUpdateSession={next => setSession(next)}
          onOpenAuth={mode => {
            setShowProfile(false)
            setAuthModal(mode)
          }}
        />
      )}

      {/* Auth Modal */}
      {authModal && (
        <AuthModal
          initialMode={authModal}
          currentName={session.profile.display_name}
          onClose={() => setAuthModal(null)}
          onAuthenticated={bundle => {
            setSession(bundle)
            setAuthModal(null)
          }}
        />
      )}
    </div>
  )
}
