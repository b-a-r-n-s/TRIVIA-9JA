import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AudioLines,
  Check,
  Copy,
  Headset,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  Send,
  Share2,
  ShieldAlert,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { api, type ChatMessage, type SessionBundle, type VoicePeer } from '../lib/api'
import {
  emitP2pEvent,
  setActiveVoiceSession,
  subscribeP2pEvents,
  WebRtcVoiceSession,
  type VoiceStatus,
} from '../lib/webrtcVoice'
import { renderAvatar } from './ChessPieces'

const QUICK_CHIPS = ['GG!', 'Nice one!', 'Who’s live?', '🔥', '😂']

const LOUNGE_CHANNELS = [
  { id: 'global:general', label: '# General' },
  { id: 'global:chess', label: '# Chess' },
  { id: 'global:trivia', label: '# Trivia' },
] as const

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

function formatClockTime(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export type ActiveCommRoom = {
  id: string
  label: string
}

/**
 * Global Lounge & Private Voice/Text Room Drawer.
 * Intentionally separated from live Chess Opponent Chat so match banter never mixes with Lounge.
 */
export function CommHub({
  session,
  initialPrivateCode,
  open,
  onClearInitialPrivateCode,
  onClose,
  onUnreadChange,
  onVoiceStateChange,
}: {
  session: SessionBundle
  initialPrivateCode?: string | null
  open: boolean
  onClearInitialPrivateCode?: () => void
  onClose: () => void
  onUnreadChange?: (count: number) => void
  onVoiceStateChange?: (active: boolean, peerCount: number) => void
}) {
  const [tab, setTab] = useState<'global' | 'private'>('global')
  const [loungeChannel, setLoungeChannel] = useState<string>('global:general')
  const [privateCode, setPrivateCode] = useState<string>('')
  const [privateInput, setPrivateInput] = useState<string>('')
  const [copiedState, setCopiedState] = useState<'code' | 'link' | null>(null)

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [voicePeers, setVoicePeers] = useState<VoicePeer[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  // Full-Duplex WebRTC Voice state
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle')
  const [voiceNote, setVoiceNote] = useState<string | null>(null)
  const [voiceRoomId, setVoiceRoomId] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)
  const [closeRangeMode, setCloseRangeMode] = useState<boolean>(
    () => localStorage.getItem('trivia9ja.echoGuard') === '1',
  )
  const [echoWarning, setEchoWarning] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speakingPeers, setSpeakingPeers] = useState<string[]>([])

  const voiceSessionRef = useRef<WebRtcVoiceSession | null>(null)
  const lastMsgIsoRef = useRef<string | null>(null)
  const unreadRef = useRef(0)
  const listRef = useRef<HTMLDivElement>(null)
  const openRef = useRef(open)
  openRef.current = open

  // Auto-open Private Room when arriving via ?room=CODE invite link
  useEffect(() => {
    if (initialPrivateCode) {
      setTab('private')
      setPrivateCode(initialPrivateCode.toUpperCase())
      onClearInitialPrivateCode?.()
    }
  }, [initialPrivateCode, onClearInitialPrivateCode])

  const activeRoomId =
    tab === 'private' && privateCode ? `private:${privateCode}` : loungeChannel

  const activeChannelObj = LOUNGE_CHANNELS.find(c => c.id === loungeChannel) ?? LOUNGE_CHANNELS[0]
  const activeRoomLabel =
    tab === 'private' && privateCode ? `Room ${privateCode}` : activeChannelObj.label
  const voiceCap = tab === 'private' ? 8 : 6

  // Reset unread count when drawer opens
  useEffect(() => {
    if (open) {
      unreadRef.current = 0
      onUnreadChange?.(0)
      window.setTimeout(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
      }, 40)
    }
  }, [open, onUnreadChange])

  useEffect(() => {
    onVoiceStateChange?.(voiceStatus === 'connected' || voiceStatus === 'connecting', voicePeers.length)
  }, [voiceStatus, voicePeers.length, onVoiceStateChange])

  const fetchRoom = useCallback(
    async (fullReload = false) => {
      if (tab === 'private' && !privateCode) return
      try {
        const res = await api.chatGet(activeRoomId, fullReload ? null : lastMsgIsoRef.current)
        setVoicePeers(res.voice_peers)

        if (fullReload) {
          setMessages(res.messages)
          const last = res.messages[res.messages.length - 1]
          lastMsgIsoRef.current = last ? last.created_at : res.server_now
        } else if (res.messages.length > 0) {
          setMessages(prev => {
            const seen = new Set(prev.map(m => m.id))
            const fresh = res.messages.filter(m => !seen.has(m.id))
            if (fresh.length === 0) return prev
            if (!openRef.current) {
              const incoming = fresh.filter(m => !m.is_self).length
              if (incoming > 0) {
                unreadRef.current += incoming
                onUnreadChange?.(unreadRef.current)
              }
            }
            return [...prev, ...fresh].slice(-80)
          })
          const last = res.messages[res.messages.length - 1]
          lastMsgIsoRef.current = last.created_at
        }
      } catch {}
    },
    [activeRoomId, onUnreadChange, privateCode, tab],
  )

  useEffect(() => {
    setMessages([])
    lastMsgIsoRef.current = null
    setChatError(null)
    void fetchRoom(true)
    const intervalMs = open ? 1800 : 6000
    const id = window.setInterval(() => void fetchRoom(false), intervalMs)
    return () => window.clearInterval(id)
  }, [activeRoomId, open, fetchRoom])

  useEffect(() => {
    return subscribeP2pEvents(ev => {
      if (ev.type === 'chat_ping' && ev.roomId === activeRoomId) {
        void fetchRoom(false)
      }
    })
  }, [activeRoomId, fetchRoom])

  useEffect(() => {
    if (open && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages.length, open])

  useEffect(() => {
    return () => {
      if (voiceSessionRef.current) {
        void voiceSessionRef.current.leave()
        setActiveVoiceSession(null)
        voiceSessionRef.current = null
      }
    }
  }, [])

  const handleSend = async (textOverride?: string, kind: 'text' | 'reaction' = 'text') => {
    const body = (textOverride ?? draft).trim()
    if (!body || sending) return
    if (!textOverride) setDraft('')
    setSending(true)
    setChatError(null)

    const tempId = `opt-${Date.now()}`
    const optimistic: ChatMessage = {
      id: tempId,
      room_id: activeRoomId,
      sender_id: session.user.id,
      sender_name: session.profile.display_name,
      sender_avatar: session.profile.avatar_url,
      body,
      kind,
      created_at: new Date().toISOString(),
      is_self: true,
    }
    setMessages(prev => [...prev, optimistic].slice(-80))

    try {
      const res = await api.chatSend(activeRoomId, body, kind)
      setMessages(prev => prev.map(m => (m.id === tempId ? res.message : m)))
      lastMsgIsoRef.current = res.message.created_at
      voiceSessionRef.current?.sendP2pEvent({ type: 'chat_ping', roomId: activeRoomId })
    } catch (e) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      setChatError(e instanceof Error ? e.message : 'Could not send message.')
    } finally {
      setSending(false)
    }
  }

  const handleJoinVoice = async (targetRoomId = activeRoomId) => {
    if (voiceSessionRef.current) {
      await voiceSessionRef.current.leave()
      setActiveVoiceSession(null)
      voiceSessionRef.current = null
    }
    setMuted(false)
    setEchoWarning(false)
    setVoiceRoomId(targetRoomId)

    const vs = new WebRtcVoiceSession({
      roomId: targetRoomId,
      selfId: session.user.id,
      closeRangeMode,
      onStatus: (st, note) => {
        setVoiceStatus(st)
        setVoiceNote(note ?? null)
        if (st === 'idle') setVoiceRoomId(null)
      },
      onPeers: peers => setVoicePeers(peers),
      onMicLevel: lvl => setMicLevel(lvl),
      onP2pEvent: ev => emitP2pEvent(ev),
      onAudioBlocked: blocked => setAudioBlocked(blocked),
      onSpeakingPeers: ids => setSpeakingPeers(ids),
      onEchoWarning: active => setEchoWarning(active),
    })
    voiceSessionRef.current = vs
    setActiveVoiceSession(vs)
    await vs.join()
  }

  const handleLeaveVoice = async () => {
    if (voiceSessionRef.current) {
      await voiceSessionRef.current.leave()
      setActiveVoiceSession(null)
      voiceSessionRef.current = null
    }
    setVoiceStatus('idle')
    setVoiceNote(null)
    setVoiceRoomId(null)
    setMuted(false)
    setEchoWarning(false)
    setMicLevel(0)
    setAudioBlocked(false)
    setSpeakingPeers([])
  }

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    voiceSessionRef.current?.setMuted(next)
  }

  const toggleEchoGuard = () => {
    const next = !closeRangeMode
    setCloseRangeMode(next)
    localStorage.setItem('trivia9ja.echoGuard', next ? '1' : '0')
    voiceSessionRef.current?.setCloseRangeMode(next)
    if (next) setEchoWarning(false)
  }

  const inAnyVoice = voiceStatus === 'connected' || voiceStatus === 'connecting'
  const inVoiceHere = inAnyVoice && voiceRoomId === activeRoomId
  const inVoiceElsewhere = inAnyVoice && voiceRoomId !== null && voiceRoomId !== activeRoomId

  const copyPrivateCode = async () => {
    if (!privateCode) return
    try {
      await navigator.clipboard.writeText(privateCode)
      setCopiedState('code')
      window.setTimeout(() => setCopiedState(null), 1800)
    } catch {}
  }

  const sharePrivateLink = async () => {
    if (!privateCode) return
    const url = `${window.location.origin}/?room=${privateCode}`
    try {
      if (navigator.share) {
        await navigator.share({ title: `Join TRIVIA 9JA Room ${privateCode}`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopiedState('link')
      window.setTimeout(() => setCopiedState(null), 1800)
    } catch {
      try {
        await navigator.clipboard.writeText(url)
        setCopiedState('link')
        window.setTimeout(() => setCopiedState(null), 1800)
      } catch {}
    }
  }

  return (
    <>
      {inAnyVoice && !open && (
        <div className="voice-mini-bar" role="region" aria-label="Active voice call controls">
          <span
            className="voice-level-dot"
            style={{ transform: `scale(${1 + micLevel * 0.55})`, opacity: muted ? 0.35 : 1 }}
          />
          <span className="voice-mini-label">
            Voice · {voicePeers.length || 1} live
          </span>
          <button
            type="button"
            className={`voice-mini-btn ${muted ? 'muted' : ''}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {muted ? <MicOff size={14} /> : <Mic size={14} />}
          </button>
          <button
            type="button"
            className="voice-mini-btn danger"
            onClick={() => void handleLeaveVoice()}
            aria-label="Leave voice call"
          >
            <PhoneOff size={14} />
          </button>
        </div>
      )}

      {open && (
        <div className="comm-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
          <aside className="comm-drawer" role="dialog" aria-modal="true" aria-label="Lounge and Private Rooms">
            <div className="comm-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {inVoiceHere ? (
                  <AudioLines size={17} color="var(--emerald-hi)" />
                ) : (
                  <Headset size={17} color="var(--emerald-hi)" />
                )}
                <strong>{activeRoomLabel}</strong>
              </div>
              <button type="button" className="icon-btn" onClick={onClose} aria-label="Close lounge">
                <X size={15} />
              </button>
            </div>

            {/* Strictly Lounge & Private Room (opponent match chat lives in MatchCommPanel!) */}
            <div className="comm-tabs">
              <button
                type="button"
                className={`comm-tab ${tab === 'global' ? 'active' : ''}`}
                onClick={() => setTab('global')}
              >
                Lounge
              </button>
              <button
                type="button"
                className={`comm-tab ${tab === 'private' ? 'active' : ''}`}
                onClick={() => setTab('private')}
              >
                Private Room
              </button>
            </div>

            {/* Scalable Lounge Channel Selector */}
            {tab === 'global' && (
              <div className="lounge-channel-strip" role="tablist" aria-label="Lounge channels">
                {LOUNGE_CHANNELS.map(ch => (
                  <button
                    key={ch.id}
                    type="button"
                    role="tab"
                    aria-selected={loungeChannel === ch.id}
                    className={`lounge-channel-pill ${loungeChannel === ch.id ? 'active' : ''}`}
                    onClick={() => setLoungeChannel(ch.id)}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            )}

            {/* Private Room Create / Share / Join Bar */}
            {tab === 'private' && (
              <div className="comm-private-bar">
                {privateCode ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className="private-code-chip">ROOM {privateCode}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ height: 28, padding: '0 8px' }}
                        onClick={() => {
                          if (inVoiceHere) void handleLeaveVoice()
                          setPrivateCode('')
                        }}
                      >
                        Leave
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={copyPrivateCode}>
                        {copiedState === 'code' ? <Check size={13} /> : <Copy size={13} />}
                        {copiedState === 'code' ? 'Copied' : 'Copy Code'}
                      </button>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void sharePrivateLink()}>
                        {copiedState === 'link' ? <Check size={13} /> : <Share2 size={13} />}
                        {copiedState === 'link' ? 'Link Copied' : 'Share Link'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm btn-block"
                      onClick={() => setPrivateCode(randomRoomCode())}
                    >
                      <Radio size={14} /> Create Private Room
                    </button>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        className="input"
                        style={{ minHeight: 36, fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
                        maxLength={8}
                        placeholder="Enter room code"
                        value={privateInput}
                        onChange={e =>
                          setPrivateInput(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={privateInput.length < 4}
                        onClick={() => {
                          setPrivateCode(privateInput)
                          setPrivateInput('')
                        }}
                      >
                        Join
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Full-Duplex Voice Stage Bar */}
            {(tab !== 'private' || privateCode) && (
              <div className={`comm-voice-bar ${inVoiceHere ? 'live' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    {inVoiceHere ? (
                      <AudioLines size={16} color="var(--emerald-hi)" />
                    ) : (
                      <Headset size={16} color="var(--ink-2)" />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: 13 }}>
                        {inVoiceHere ? 'Voice Stage Live' : `Voice Stage (${voicePeers.length}/${voiceCap})`}
                      </strong>
                      <small className="muted" style={{ fontSize: 11 }}>
                        {inVoiceHere
                          ? voiceNote || 'Audio connected'
                          : inVoiceElsewhere
                            ? 'In voice in another room'
                            : 'Echo-cancelled · Tap to talk'}
                      </small>
                    </div>
                  </div>

                  {inVoiceHere ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className={`icon-btn ${muted ? '' : 'voice-live-mic'}`}
                        onClick={toggleMute}
                        aria-label={muted ? 'Unmute mic' : 'Mute mic'}
                        style={
                          !muted && micLevel > 0.1
                            ? { boxShadow: `0 0 0 ${Math.round(micLevel * 6)}px rgba(19, 184, 116, 0.35)` }
                            : undefined
                        }
                      >
                        {muted ? <MicOff size={15} /> : <Mic size={15} />}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        style={{ height: 34, padding: '0 10px' }}
                        onClick={() => void handleLeaveVoice()}
                      >
                        <PhoneOff size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={voiceStatus === 'connecting'}
                      onClick={() => void handleJoinVoice(activeRoomId)}
                    >
                      <PhoneCall size={14} /> {inVoiceElsewhere ? 'Switch here' : 'Join Voice'}
                    </button>
                  )}
                </div>

                {/* Close-Range (<1m) Echo Guard Toggle */}
                <div className="echo-guard-row">
                  <button
                    type="button"
                    className={`echo-guard-pill ${closeRangeMode ? 'active' : ''}`}
                    onClick={toggleEchoGuard}
                    title="Auto-gates your mic while the other person speaks so two nearby phones never echo"
                  >
                    <ShieldAlert size={12} />
                    <span>&lt;1m Echo Guard {closeRangeMode ? 'ON' : 'OFF'}</span>
                  </button>
                  {echoWarning && !closeRangeMode && (
                    <span className="echo-warn-hint">Echo detected — turn on &lt;1m Guard</span>
                  )}
                </div>

                {inVoiceHere && audioBlocked && (
                  <button
                    type="button"
                    className="voice-unlock-btn"
                    onClick={() => void voiceSessionRef.current?.unlockAudio()}
                  >
                    <Volume2 size={14} /> Tap to hear voice
                  </button>
                )}

                {voicePeers.length > 0 && (
                  <div className="voice-peer-row">
                    {voicePeers.map(p => {
                      const isSpeaking = p.is_self
                        ? !muted && micLevel > 0.08
                        : speakingPeers.includes(p.user_id)
                      return (
                        <span
                          key={p.user_id}
                          className={`voice-peer-pill ${isSpeaking ? 'speaking' : ''}`}
                        >
                          <span className="avatar-circle" style={{ width: 20, height: 20 }}>
                            {renderAvatar(p.avatar_url)}
                          </span>
                          <span>{p.is_self ? 'You' : p.display_name}</span>
                          {p.muted && <MicOff size={11} color="var(--danger)" />}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Text Messages Feed */}
            <div className="comm-messages" ref={listRef}>
              {tab === 'private' && !privateCode ? (
                <div className="muted" style={{ textAlign: 'center', padding: '42px 14px', fontSize: 13 }}>
                  <Users size={22} style={{ opacity: 0.5, marginBottom: 8 }} />
                  <div>Create a private room or paste a friend&apos;s code to hang out in text &amp; voice.</div>
                </div>
              ) : messages.length === 0 ? (
                <div className="muted" style={{ textAlign: 'center', padding: '42px 14px', fontSize: 13 }}>
                  No messages in {activeRoomLabel} yet. Say hello below.
                </div>
              ) : (
                messages.map(m => (
                  <div key={m.id} className={`comm-msg ${m.is_self ? 'self' : ''}`}>
                    {!m.is_self && (
                      <span className="avatar-circle" style={{ width: 26, height: 26 }}>
                        {renderAvatar(m.sender_avatar)}
                      </span>
                    )}
                    <div className={`comm-bubble ${m.kind === 'reaction' ? 'reaction' : ''}`}>
                      <div className="comm-bubble-meta">
                        <span>{m.is_self ? 'You' : m.sender_name}</span>
                        <span>{formatClockTime(m.created_at)}</span>
                      </div>
                      <p>{m.body}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {chatError && (
              <div className="alert alert-error" style={{ margin: '0 14px 8px', padding: '8px 12px', fontSize: 12 }}>
                {chatError}
              </div>
            )}

            {(tab !== 'private' || privateCode) && (
              <div className="comm-composer-wrap">
                <div className="comm-quick-chips">
                  {QUICK_CHIPS.map(chip => (
                    <button
                      key={chip}
                      type="button"
                      className="comm-chip"
                      onClick={() => void handleSend(chip, 'reaction')}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <form
                  className="comm-input-row"
                  onSubmit={e => {
                    e.preventDefault()
                    void handleSend()
                  }}
                >
                  <input
                    className="input"
                    style={{ minHeight: 40 }}
                    maxLength={280}
                    placeholder={`Message ${activeRoomLabel}…`}
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    style={{ height: 40, width: 42, padding: 0, flexShrink: 0 }}
                    disabled={sending || !draft.trim()}
                    aria-label="Send message"
                  >
                    <Send size={15} />
                  </button>
                </form>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}
