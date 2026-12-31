import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Brain, Compass, Crown, Moon, Sparkles, Sun, Trophy, Volume2, VolumeX } from 'lucide-react'
import { api, type ActivePlayer, type SessionBundle, type TriviaMode } from './lib/api'
import { isSoundEnabled, setSoundEnabled, sfx } from './lib/sound'
import {
  detectOptimalTier,
  nextRenderTier,
  saveRenderTier,
  type RenderTier,
} from './three/deviceTier'
import { ErrorBoundary3D } from './three/ErrorBoundary3D'
import { ArenaHome } from './components/ArenaHome'
import { TriviaHub } from './components/TriviaHub'
import { TriviaGame } from './components/TriviaGame'
import { FriendTrivia } from './components/FriendTrivia'
import { ChessArena } from './components/ChessArena'
import { RankingsView } from './components/RankingsView'
import { AuthModal } from './components/AuthModal'
import { ProfileModal } from './components/ProfileModal'
import { renderAvatar } from './components/ChessPieces'

const HeroScene3D = lazy(() =>
  import('./three/HeroScene3D').then(m => ({ default: m.HeroScene3D })),
)

type NavSection = 'arena' | 'trivia' | 'chess' | 'rankings'
type ActiveTriviaView =
  | { kind: 'hub' }
  | { kind: 'play'; mode: TriviaMode; level: number | null }
  | { kind: 'friend'; inviteCode?: string | null }

const FALLBACK_SESSION: SessionBundle = {
  user: { id: 'local-preview', email: null, is_guest: true },
  profile: {
    user_id: 'local-preview',
    display_name: 'NaijaPlayer',
    username: null,
    avatar_url: 'emoji:eagle',
    age: null,
    bio: '',
    theme: 'dark',
    preferred_language: 'en',
  },
  progress: {
    user_id: 'local-preview',
    coins: 150,
    current_level: 1,
    levels_completed: 0,
    total_correct: 0,
    total_answered: 0,
    chess_elo: 1200,
    chess_wins: 0,
    chess_losses: 0,
    chess_draws: 0,
  },
}

const TIER_LABEL: Record<RenderTier, string> = {
  high: '3D',
  lite: 'LITE',
  css: '2D',
}

export default function App() {
  const [session, setSession] = useState<SessionBundle>(FALLBACK_SESSION)
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    (localStorage.getItem('trivia9ja.theme') as 'dark' | 'light') || 'dark',
  )
  const [renderTier, setRenderTier] = useState<RenderTier>(() => detectOptimalTier())
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [section, setSection] = useState<NavSection>('arena')
  const [triviaView, setTriviaView] = useState<ActiveTriviaView>({ kind: 'hub' })
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([])

  const [chessInviteCode, setChessInviteCode] = useState<string | null>(null)
  const [chessTargetUser, setChessTargetUser] = useState<string | null>(null)
  const [chessQuickMatch, setChessQuickMatch] = useState(false)
  const [chessInMatch, setChessInMatch] = useState(false)

  const [showProfile, setShowProfile] = useState(false)
  const [authModal, setAuthModal] = useState<'register' | 'login' | null>(null)

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.me()
      setSession(data)
      if (data.profile.theme === 'dark' || data.profile.theme === 'light') {
        setTheme(data.profile.theme)
      }
    } catch {}
  }, [])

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('trivia9ja.theme', theme)
  }, [theme])

  useEffect(() => {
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
  }, [session.user.id])

  const updateCoins = useCallback((coins: number) => {
    setSession(prev => ({ ...prev, progress: { ...prev.progress, coins } }))
  }, [])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    sfx.click()
    void api.updateProfile({ theme: next }).catch(() => {})
  }

  const cycleRenderTier = () => {
    const next = nextRenderTier(renderTier)
    setRenderTier(next)
    saveRenderTier(next)
    sfx.click()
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

  const inActiveChess = section === 'chess' && chessInMatch
  const inActiveTrivia = section === 'trivia' && triviaView.kind !== 'hub'

  return (
    <div className="spatial-shell">
      {/* Persistent Full-Viewport 3D Studio Backdrop (unmounts when entering live 3D Chess so only 1 WebGL context runs!) */}
      {!inActiveChess && (
        <ErrorBoundary3D fallback={null}>
          <Suspense fallback={null}>
            <HeroScene3D
              theme={theme}
              tier={renderTier}
              dimmed={section !== 'arena'}
              onSelectTrivia={() => openSection('trivia')}
              onSelectChess={() => openSection('chess')}
            />
          </Suspense>
        </ErrorBoundary3D>
      )}

      {/* Floating Spatial Top Rail */}
      <div className="spatial-topbar-wrap">
        <header className="spatial-topbar">
          <button type="button" className="brand-mark" onClick={() => openSection('arena')}>
            <span className="brand-prism" aria-hidden="true">
              <svg viewBox="0 0 28 28" width="24" height="24" fill="none">
                <polygon
                  points="14,2 25,14 14,26 3,14"
                  fill="var(--emerald)"
                  stroke="var(--brass-hi)"
                  strokeWidth="1.4"
                />
                <polygon points="14,2 19,14 14,26 9,14" fill="rgba(255,255,255,0.22)" />
              </svg>
            </span>
            <span className="brand-text">
              TRIVIA <em>9JA</em>
            </span>
          </button>

          <nav className="top-links" aria-label="Primary navigation">
            <button
              type="button"
              className={`top-link ${section === 'arena' ? 'active' : ''}`}
              onClick={() => openSection('arena')}
            >
              Arena
            </button>
            <button
              type="button"
              className={`top-link ${section === 'trivia' ? 'active' : ''}`}
              onClick={() => openSection('trivia')}
            >
              Trivia
            </button>
            <button
              type="button"
              className={`top-link ${section === 'chess' ? 'active' : ''}`}
              onClick={() => openSection('chess')}
            >
              Chess
            </button>
            <button
              type="button"
              className={`top-link ${section === 'rankings' ? 'active' : ''}`}
              onClick={() => openSection('rankings')}
            >
              Rankings
            </button>
          </nav>

          <div className="header-utils">
            <button
              type="button"
              className="tier-pill"
              onClick={cycleRenderTier}
              title="Adaptive graphics quality: click to cycle 3D / Lite / 2D"
            >
              <Sparkles size={12} color="var(--emerald-hi)" />
              {TIER_LABEL[renderTier]}
            </button>

            <div className="coin-pill" title="Coins balance">
              <span className="coin-dot" aria-hidden="true" />
              {session.progress.coins}
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleSound}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
            >
              {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="Switch between Spatial Obsidian Dark and Kinetic Ceramic Light"
              title={theme === 'dark' ? 'Switch to Ceramic Daylight' : 'Switch to Spatial Obsidian'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <button type="button" className="profile-chip" onClick={() => setShowProfile(true)}>
              <span className="avatar-circle">{renderAvatar(session.profile.avatar_url)}</span>
              <span className="profile-chip-name">{session.profile.display_name}</span>
            </button>
          </div>
        </header>
      </div>

      {/* Main Content Layer */}
      <main className={`spatial-main ${inActiveChess ? 'immersive-chess' : ''}`}>
        {section === 'arena' && (
          <ArenaHome
            session={session}
            theme={theme}
            tier={renderTier}
            activePlayers={activePlayers}
            onStartSolo={() => {
              setSection('trivia')
              setTriviaView({ kind: 'play', mode: 'solo', level: Math.min(session.progress.current_level, 10) })
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
            onGoChess={() => openSection('chess')}
            onQuickMatchChess={() => {
              setSection('chess')
              setChessQuickMatch(true)
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
            onChallengePlayer={uid => {
              setSection('chess')
              setChessTargetUser(uid)
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'hub' && (
          <TriviaHub
            session={session}
            onPlaySoloLevel={lvl => {
              setTriviaView({ kind: 'play', mode: 'solo', level: lvl })
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
            onPlayCommunity={() => {
              setTriviaView({ kind: 'play', mode: 'community', level: null })
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
            onPlayFriend={() => {
              setTriviaView({ kind: 'friend' })
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }}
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
            theme={theme}
            tier={renderTier}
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
            onInMatchChange={setChessInMatch}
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

      {/* Floating Spatial Bottom Dock — visible on Home Arena & Mobile; hidden during matches and desktop lobbies */}
      {!inActiveChess && !inActiveTrivia && (
        <div className={`spatial-dock-wrap ${section !== 'arena' ? 'mobile-only-dock' : ''}`}>
          <nav className="spatial-dock" aria-label="Spatial dock navigation">
            <button
              type="button"
              className={`dock-item ${section === 'arena' ? 'active' : ''}`}
              onClick={() => openSection('arena')}
            >
              <Compass size={18} />
              <span>Arena</span>
            </button>
            <button
              type="button"
              className={`dock-item ${section === 'trivia' ? 'active' : ''}`}
              onClick={() => openSection('trivia')}
            >
              <Brain size={18} />
              <span>Trivia</span>
            </button>
            <button
              type="button"
              className={`dock-item ${section === 'chess' ? 'active' : ''}`}
              onClick={() => openSection('chess')}
            >
              <Crown size={18} />
              <span>Chess</span>
            </button>
            <button
              type="button"
              className={`dock-item ${section === 'rankings' ? 'active' : ''}`}
              onClick={() => openSection('rankings')}
            >
              <Trophy size={18} />
              <span>Ranks</span>
            </button>
          </nav>
        </div>
      )}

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
