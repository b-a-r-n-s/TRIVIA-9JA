import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { AudioLines, Brain, Compass, Crown, Headset, Moon, Sun, Trophy, Volume2, VolumeX } from 'lucide-react'
import { api, type ActivePlayer, type BoardThemeId, type SessionBundle, type TriviaMode } from './lib/api'
import { isSoundEnabled, setSoundEnabled, sfx } from './lib/sound'
import {
  detectOptimalTier,
  saveRenderTier,
  supportsWebGL,
  toggle2d3d,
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
import { CommHub, type ActiveCommRoom } from './components/CommHub'
import { renderAvatar } from './components/ChessPieces'

const HeroScene3D = lazy(() =>
  import('./three/HeroScene3D').then(m => ({ default: m.HeroScene3D })),
)

type NavSection = 'arena' | 'trivia' | 'chess' | 'rankings'
type ActiveTriviaView =
  | { kind: 'hub' }
  | { kind: 'play'; mode: TriviaMode; level: number | null }
  | { kind: 'friend'; inviteCode?: string | null }

type NavHistoryState = {
  trivia9jaNav: true
  section: NavSection
  triviaView: ActiveTriviaView
  chessInMatch: boolean
  showProfile: boolean
  showComm: boolean
  authModal: 'register' | 'login' | null
}

const FALLBACK_SESSION: SessionBundle = {
  user: { id: 'local-preview', email: null, is_guest: true },
  profile: {
    user_id: 'local-preview',
    display_name: 'Guest',
    username: null,
    avatar_url: 'bust:slate',
    age: null,
    bio: '',
    theme: 'dark',
    board_theme: 'auto',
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

function makeNavState(partial: Partial<Omit<NavHistoryState, 'trivia9jaNav'>> = {}): NavHistoryState {
  return {
    trivia9jaNav: true,
    section: partial.section ?? 'arena',
    triviaView: partial.triviaView ?? { kind: 'hub' },
    chessInMatch: partial.chessInMatch ?? false,
    showProfile: partial.showProfile ?? false,
    showComm: partial.showComm ?? false,
    authModal: partial.authModal ?? null,
  }
}

export default function App() {
  const [session, setSession] = useState<SessionBundle>(FALLBACK_SESSION)
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    (localStorage.getItem('trivia9ja.theme') as 'dark' | 'light') || 'dark',
  )
  const [boardTheme, setBoardTheme] = useState<BoardThemeId>(
    () => (localStorage.getItem('trivia9ja.boardTheme') as BoardThemeId) || 'auto',
  )
  const [renderTier, setRenderTier] = useState<RenderTier>(() => detectOptimalTier())
  const [canUse3d] = useState(() => supportsWebGL())
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [section, setSection] = useState<NavSection>('arena')
  const [triviaView, setTriviaView] = useState<ActiveTriviaView>({ kind: 'hub' })
  const [activePlayers, setActivePlayers] = useState<ActivePlayer[]>([])

  const [chessInviteCode, setChessInviteCode] = useState<string | null>(null)
  const [chessTargetUser, setChessTargetUser] = useState<string | null>(null)
  const [chessQuickMatch, setChessQuickMatch] = useState(false)
  const [chessInMatch, setChessInMatch] = useState(false)
  const [exitMatchSignal, setExitMatchSignal] = useState(0)

  const [showProfile, setShowProfile] = useState(false)
  const [showComm, setShowComm] = useState(false)
  const [privateRoomCode, setPrivateRoomCode] = useState<string | null>(null)
  const [, setCommRoom] = useState<ActiveCommRoom | null>(null)
  const [unreadComm, setUnreadComm] = useState(0)
  const [voiceLive, setVoiceLive] = useState(false)
  const [authModal, setAuthModal] = useState<'register' | 'login' | null>(null)

  const navRef = useRef<NavHistoryState>(makeNavState())
  navRef.current = makeNavState({ section, triviaView, chessInMatch, showProfile, showComm, authModal })
  const isPoppingRef = useRef(false)

  const refreshSession = useCallback(async () => {
    try {
      const data = await api.me()
      setSession(data)
      if (data.profile.theme === 'dark' || data.profile.theme === 'light') {
        setTheme(data.profile.theme)
      }
      if (data.profile.board_theme) {
        setBoardTheme(data.profile.board_theme)
        localStorage.setItem('trivia9ja.boardTheme', data.profile.board_theme)
      }
    } catch {}
  }, [])

  const pushNav = useCallback((next: NavHistoryState) => {
    const cur = navRef.current
    const same =
      cur.section === next.section &&
      cur.chessInMatch === next.chessInMatch &&
      cur.showProfile === next.showProfile &&
      cur.showComm === next.showComm &&
      cur.authModal === next.authModal &&
      cur.triviaView.kind === next.triviaView.kind &&
      (cur.triviaView.kind !== 'play' ||
        (next.triviaView.kind === 'play' &&
          cur.triviaView.mode === next.triviaView.mode &&
          cur.triviaView.level === next.triviaView.level))
    if (!same) {
      window.history.pushState(next, '')
    }
    navRef.current = next
  }, [])

  useEffect(() => {
    void refreshSession()
    const params = new URLSearchParams(window.location.search)
    const chessCode = params.get('chess')
    const triviaCode = params.get('trivia')
    const roomCode = params.get('room')
    const baseHome = makeNavState({ section: 'arena' })
    window.history.replaceState(baseHome, '', window.location.pathname)

    if (chessCode) {
      const next = makeNavState({ section: 'chess' })
      setSection('chess')
      setChessInviteCode(chessCode.toUpperCase())
      window.history.pushState(next, '')
      navRef.current = next
    } else if (triviaCode) {
      const tv: ActiveTriviaView = { kind: 'friend', inviteCode: triviaCode.toUpperCase() }
      const next = makeNavState({ section: 'trivia', triviaView: tv })
      setSection('trivia')
      setTriviaView(tv)
      window.history.pushState(next, '')
      navRef.current = next
    } else if (roomCode) {
      const next = makeNavState({ section: 'arena', showComm: true })
      setPrivateRoomCode(roomCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
      setShowComm(true)
      window.history.pushState(next, '')
      navRef.current = next
    }
  }, [refreshSession])

  // Browser & mobile hardware Back button steps backward through in-app views instead of closing the site
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const incoming = e.state as NavHistoryState | null
      const target = incoming?.trivia9jaNav ? incoming : makeNavState({ section: 'arena' })
      const wasInChessMatch = navRef.current.chessInMatch
      const wasInTriviaPlay = navRef.current.triviaView.kind !== 'hub'

      isPoppingRef.current = true
      if (wasInChessMatch && !target.chessInMatch) {
        setExitMatchSignal(s => s + 1)
      }
      if (wasInTriviaPlay && target.triviaView.kind === 'hub') {
        void refreshSession()
      }

      setSection(target.section)
      setTriviaView(target.triviaView)
      setChessInMatch(target.chessInMatch)
      setShowProfile(target.showProfile)
      setShowComm(Boolean(target.showComm))
      setAuthModal(target.authModal)
      navRef.current = target

      window.setTimeout(() => {
        isPoppingRef.current = false
      }, 0)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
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

  const handleChangeBoardTheme = useCallback((next: BoardThemeId) => {
    setBoardTheme(next)
    localStorage.setItem('trivia9ja.boardTheme', next)
    sfx.click()
    void api.updateProfile({ board_theme: next }).catch(() => {})
  }, [])

  const openComm = useCallback(() => {
    const nextState = makeNavState({ ...navRef.current, showComm: true, showProfile: false, authModal: null })
    pushNav(nextState)
    setShowComm(true)
    setShowProfile(false)
    setAuthModal(null)
  }, [pushNav])

  const closeComm = useCallback(() => {
    const st = window.history.state as NavHistoryState | null
    if (st?.trivia9jaNav && st.showComm) {
      window.history.back()
    } else {
      setShowComm(false)
    }
  }, [])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
    if (next) sfx.click()
  }

  const openSection = useCallback(
    (next: NavSection) => {
      sfx.click()
      const nextTv: ActiveTriviaView = next === 'trivia' ? { kind: 'hub' } : triviaView
      const nextState = makeNavState({
        section: next,
        triviaView: nextTv,
        chessInMatch: false,
        showProfile: false,
        authModal: null,
      })
      if (navRef.current.chessInMatch) {
        setExitMatchSignal(s => s + 1)
      }
      pushNav(nextState)
      setSection(next)
      if (next === 'trivia') setTriviaView({ kind: 'hub' })
      setChessInMatch(false)
      setShowProfile(false)
      setAuthModal(null)
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    },
    [pushNav, triviaView],
  )

  const openTriviaView = useCallback(
    (nextTv: ActiveTriviaView) => {
      const nextState = makeNavState({
        section: 'trivia',
        triviaView: nextTv,
        chessInMatch: false,
        showProfile: false,
        authModal: null,
      })
      pushNav(nextState)
      setSection('trivia')
      setTriviaView(nextTv)
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    },
    [pushNav],
  )

  const exitTriviaView = useCallback(() => {
    const st = window.history.state as NavHistoryState | null
    if (st?.trivia9jaNav && st.triviaView?.kind !== 'hub') {
      window.history.back()
    } else {
      setTriviaView({ kind: 'hub' })
      void refreshSession()
    }
  }, [refreshSession])

  const openProfile = useCallback(() => {
    const nextState = makeNavState({ ...navRef.current, showProfile: true, authModal: null })
    pushNav(nextState)
    setShowProfile(true)
    setAuthModal(null)
  }, [pushNav])

  const closeProfile = useCallback(() => {
    const st = window.history.state as NavHistoryState | null
    if (st?.trivia9jaNav && st.showProfile) {
      window.history.back()
    } else {
      setShowProfile(false)
    }
  }, [])

  const openAuth = useCallback(
    (mode: 'register' | 'login', replaceCurrent = false) => {
      const nextState = makeNavState({ ...navRef.current, showProfile: false, authModal: mode })
      if (replaceCurrent) {
        window.history.replaceState(nextState, '')
        navRef.current = nextState
      } else {
        pushNav(nextState)
      }
      setShowProfile(false)
      setAuthModal(mode)
    },
    [pushNav],
  )

  const closeAuth = useCallback(() => {
    const st = window.history.state as NavHistoryState | null
    if (st?.trivia9jaNav && st.authModal) {
      window.history.back()
    } else {
      setAuthModal(null)
    }
  }, [])

  const handleChessInMatchChange = useCallback(
    (inMatch: boolean) => {
      if (isPoppingRef.current) {
        setChessInMatch(inMatch)
        return
      }
      if (inMatch && !navRef.current.chessInMatch) {
        const nextState = makeNavState({ ...navRef.current, section: 'chess', chessInMatch: true })
        pushNav(nextState)
        setChessInMatch(true)
      } else if (!inMatch && navRef.current.chessInMatch) {
        setChessInMatch(false)
        const st = window.history.state as NavHistoryState | null
        if (st?.trivia9jaNav && st.chessInMatch) {
          window.history.back()
        }
      }
    },
    [pushNav],
  )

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
            {canUse3d && (
              <button
                type="button"
                className={`tier-pill ${renderTier !== 'css' ? 'active-3d' : ''}`}
                onClick={() => {
                  const next = toggle2d3d(renderTier)
                  setRenderTier(next)
                  saveRenderTier(next)
                  sfx.click()
                }}
                title={renderTier === 'css' ? 'Switch to 3D view' : 'Switch to 2D view'}
                aria-label={renderTier === 'css' ? 'Switch to 3D view' : 'Switch to 2D view'}
              >
                {renderTier === 'css' ? '2D' : '3D'}
              </button>
            )}

            <div className="coin-pill" title="Coins balance">
              <span className="coin-dot" aria-hidden="true" />
              {session.progress.coins}
            </div>

            <button
              type="button"
              className={`icon-btn comm-trigger-btn ${voiceLive ? 'voice-live' : ''}`}
              onClick={openComm}
              aria-label="Open voice and text chat"
              title="Voice & Text Chat"
            >
              {voiceLive ? <AudioLines size={15} /> : <Headset size={15} />}
              {unreadComm > 0 && <span className="badge-dot">{unreadComm}</span>}
              {voiceLive && <span className="voice-active-pip" aria-hidden="true" />}
            </button>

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
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <button
              type="button"
              className="profile-chip"
              onClick={openProfile}
              aria-label="Open profile"
            >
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
            onStartSolo={() =>
              openTriviaView({ kind: 'play', mode: 'solo', level: Math.min(session.progress.current_level, 10) })
            }
            onGoChess={() => openSection('chess')}
            onQuickMatchChess={() => {
              setChessQuickMatch(true)
              openSection('chess')
            }}
            onChallengePlayer={uid => {
              setChessTargetUser(uid)
              openSection('chess')
            }}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'hub' && (
          <TriviaHub
            session={session}
            onPlaySoloLevel={lvl => openTriviaView({ kind: 'play', mode: 'solo', level: lvl })}
            onPlayCommunity={() => openTriviaView({ kind: 'play', mode: 'community', level: null })}
            onPlayFriend={() => openTriviaView({ kind: 'friend' })}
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
            onPromptSaveAccount={() => openAuth('register')}
            onPlayNextLevel={nextLvl => openTriviaView({ kind: 'play', mode: 'solo', level: nextLvl })}
            onExit={exitTriviaView}
          />
        )}

        {section === 'trivia' && triviaView.kind === 'friend' && (
          <FriendTrivia
            userId={session.user.id}
            initialCode={triviaView.inviteCode}
            onCoinsChange={updateCoins}
            onActiveRoomChange={setCommRoom}
            onExit={exitTriviaView}
          />
        )}

        {section === 'chess' && (
          <ChessArena
            session={session}
            theme={theme}
            boardTheme={boardTheme}
            tier={renderTier}
            initialInviteCode={chessInviteCode}
            initialTargetUserId={chessTargetUser}
            autoQuickMatch={chessQuickMatch}
            exitMatchSignal={exitMatchSignal}
            unreadComm={unreadComm}
            voiceLive={voiceLive}
            onChangeBoardTheme={handleChangeBoardTheme}
            onActiveRoomChange={setCommRoom}
            onOpenComm={openComm}
            onClearAutoActions={() => {
              setChessInviteCode(null)
              setChessTargetUser(null)
              setChessQuickMatch(false)
            }}
            onCoinsChange={updateCoins}
            onSessionRefresh={() => void refreshSession()}
            onInMatchChange={handleChessInMatchChange}
          />
        )}

        {section === 'rankings' && (
          <RankingsView
            currentUserId={session.user.id}
            onStartCommunity={() => openTriviaView({ kind: 'play', mode: 'community', level: null })}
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

      {/* Core App-Wide Lounge & Private Voice/Text Room Drawer */}
      <CommHub
        session={session}
        initialPrivateCode={privateRoomCode}
        onClearInitialPrivateCode={() => setPrivateRoomCode(null)}
        open={showComm}
        onClose={closeComm}
        onUnreadChange={setUnreadComm}
        onVoiceStateChange={active => setVoiceLive(active)}
      />

      {showProfile && (
        <ProfileModal
          session={session}
          onClose={closeProfile}
          onUpdateSession={next => setSession(next)}
          onOpenAuth={mode => openAuth(mode, true)}
        />
      )}

      {authModal && (
        <AuthModal
          initialMode={authModal}
          currentName={session.profile.display_name}
          isGuest={session.user.is_guest}
          onClose={closeAuth}
          onAuthenticated={bundle => {
            setSession(bundle)
            closeAuth()
          }}
        />
      )}
    </div>
  )
}
