import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AudioLines,
  Headset,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  ShieldAlert,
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

const MATCH_CHIPS = ['GG!', 'Nice move!', 'Rematch?', '🔥']

function formatClockTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

/**
 * Dedicated Opponent Match Chat & Full-Duplex Voice Panel.
 * Strictly scoped to `chess:${gameId}` — never mixes with Lounge or Private Rooms,
 * and never overlays a blocking backdrop over the chessboard.
 */
export function MatchCommPanel({
  roomId,
  opponentName,
  session,
  onCloseMobile,
  onUnreadChange,
  onVoiceStateChange,
}: {
  roomId: string
  opponentName: string
  session: SessionBundle
  onCloseMobile?: () => void
  onUnreadChange?: (count: number) => void
  onVoiceStateChange?: (active: boolean) => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [voicePeers, setVoicePeers] = useState<VoicePeer[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle')
  const [voiceNote, setVoiceNote] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)
  const [closeRangeMode, setCloseRangeMode] = useState<boolean>(
    () => localStorage.getItem('trivia9ja.echoGuard') === '1',
  )
  const [echoWarning, setEchoWarning] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [audioBlocked, setAudioBlocked] = useState(false)
  const [speakingPeers, setSpeakingPeers] = useState<string[]>([])

  const voiceRef = useRef<WebRtcVoiceSession | null>(null)
  const lastMsgIsoRef = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const unreadRef = useRef(0)

  const inVoice = voiceStatus === 'connected' || voiceStatus === 'connecting'

  useEffect(() => {
    onVoiceStateChange?.(inVoice)
  }, [inVoice, onVoiceStateChange])

  const fetchMessages = useCallback(
    async (fullReload = false) => {
      try {
        const res = await api.chatGet(roomId, fullReload ? null : lastMsgIsoRef.current)
        setVoicePeers(res.voice_peers)
        if (fullReload) {
          setMessages(res.messages)
          const last = res.messages[res.messages.length - 1]
          lastMsgIsoRef.current = last ? last.created_at : res.server_now
          unreadRef.current = 0
          onUnreadChange?.(0)
        } else if (res.messages.length > 0) {
          setMessages(prev => {
            const seen = new Set(prev.map(m => m.id))
            const fresh = res.messages.filter(m => !seen.has(m.id))
            if (fresh.length === 0) return prev
            const incoming = fresh.filter(m => !m.is_self).length
            if (incoming > 0 && onUnreadChange) {
              unreadRef.current += incoming
              onUnreadChange(unreadRef.current)
            }
            return [...prev, ...fresh].slice(-60)
          })
          lastMsgIsoRef.current = res.messages[res.messages.length - 1].created_at
        }
      } catch {}
    },
    [roomId, onUnreadChange],
  )

  useEffect(() => {
    void fetchMessages(true)
    const id = window.setInterval(() => void fetchMessages(false), 1800)
    return () => window.clearInterval(id)
  }, [fetchMessages])

  useEffect(() => {
    return subscribeP2pEvents(ev => {
      if (ev.type === 'chat_ping' && ev.roomId === roomId) {
        void fetchMessages(false)
      }
    })
  }, [roomId, fetchMessages])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length])

  useEffect(() => {
    return () => {
      if (voiceRef.current) {
        void voiceRef.current.leave()
        setActiveVoiceSession(null)
        voiceRef.current = null
      }
    }
  }, [roomId])

  const handleSend = async (textOverride?: string, kind: 'text' | 'reaction' = 'text') => {
    const body = (textOverride ?? draft).trim()
    if (!body || sending) return
    if (!textOverride) setDraft('')
    setSending(true)
    setChatError(null)

    const tempId = `mopt-${Date.now()}`
    const optimistic: ChatMessage = {
      id: tempId,
      room_id: roomId,
      sender_id: session.user.id,
      sender_name: session.profile.display_name,
      sender_avatar: session.profile.avatar_url,
      body,
      kind,
      created_at: new Date().toISOString(),
      is_self: true,
    }
    setMessages(prev => [...prev, optimistic].slice(-60))

    try {
      const res = await api.chatSend(roomId, body, kind)
      setMessages(prev => prev.map(m => (m.id === tempId ? res.message : m)))
      lastMsgIsoRef.current = res.message.created_at
      voiceRef.current?.sendP2pEvent({ type: 'chat_ping', roomId })
    } catch (err) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      setChatError(err instanceof Error ? err.message : 'Message failed.')
    } finally {
      setSending(false)
    }
  }

  const handleJoinVoice = async () => {
    if (voiceRef.current) {
      await voiceRef.current.leave()
      setActiveVoiceSession(null)
      voiceRef.current = null
    }
    setMuted(false)
    setEchoWarning(false)
    const vs = new WebRtcVoiceSession({
      roomId,
      selfId: session.user.id,
      closeRangeMode,
      onStatus: (st, note) => {
        setVoiceStatus(st)
        setVoiceNote(note ?? null)
      },
      onPeers: peers => setVoicePeers(peers),
      onMicLevel: lvl => setMicLevel(lvl),
      onP2pEvent: ev => emitP2pEvent(ev),
      onAudioBlocked: blocked => setAudioBlocked(blocked),
      onSpeakingPeers: ids => setSpeakingPeers(ids),
      onEchoWarning: active => setEchoWarning(active),
    })
    voiceRef.current = vs
    setActiveVoiceSession(vs)
    await vs.join()
  }

  const handleLeaveVoice = async () => {
    if (voiceRef.current) {
      await voiceRef.current.leave()
      setActiveVoiceSession(null)
      voiceRef.current = null
    }
    setVoiceStatus('idle')
    setVoiceNote(null)
    setMuted(false)
    setEchoWarning(false)
    setMicLevel(0)
    setAudioBlocked(false)
    setSpeakingPeers([])
  }

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    voiceRef.current?.setMuted(next)
  }

  const toggleEchoGuard = () => {
    const next = !closeRangeMode
    setCloseRangeMode(next)
    localStorage.setItem('trivia9ja.echoGuard', next ? '1' : '0')
    voiceRef.current?.setCloseRangeMode(next)
    if (next) setEchoWarning(false)
  }

  return (
    <div className="match-comm-panel">
      <div className="match-comm-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {inVoice ? (
            <AudioLines size={14} color="var(--emerald-hi)" />
          ) : (
            <Headset size={14} color="var(--emerald-hi)" />
          )}
          <span className="match-comm-title">vs {opponentName}</span>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            className="icon-btn"
            style={{ width: 26, height: 26 }}
            onClick={onCloseMobile}
            aria-label="Close match chat"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Compact Voice Bar */}
      <div className={`match-voice-strip ${inVoice ? 'live' : ''}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <small className="muted" style={{ fontSize: 11, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {inVoice ? voiceNote || 'Audio live' : 'Opponent voice'}
          </small>
          {inVoice ? (
            <div style={{ display: 'flex', gap: 5 }}>
              <button
                type="button"
                className={`icon-btn ${muted ? '' : 'voice-live-mic'}`}
                style={{ width: 28, height: 28 }}
                onClick={toggleMute}
                aria-label={muted ? 'Unmute mic' : 'Mute mic'}
              >
                {muted ? <MicOff size={13} /> : <Mic size={13} />}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ height: 28, padding: '0 8px' }}
                onClick={() => void handleLeaveVoice()}
                aria-label="Leave voice"
              >
                <PhoneOff size={12} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ height: 28, padding: '0 9px', fontSize: 11 }}
              onClick={() => void handleJoinVoice()}
            >
              <PhoneCall size={12} /> Talk
            </button>
          )}
        </div>

        <div className="echo-guard-row">
          <button
            type="button"
            className={`echo-guard-pill ${closeRangeMode ? 'active' : ''}`}
            onClick={toggleEchoGuard}
            title="Auto-gates your mic when opponent speaks so close-range phones (<1m) never echo"
          >
            <ShieldAlert size={11} />
            <span>&lt;1m Guard {closeRangeMode ? 'ON' : 'OFF'}</span>
          </button>
          {echoWarning && !closeRangeMode && (
            <span className="echo-warn-hint">Echo! Tap &lt;1m Guard</span>
          )}
        </div>

        {inVoice && audioBlocked && (
          <button
            type="button"
            className="voice-unlock-btn"
            style={{ height: 28, fontSize: 11 }}
            onClick={() => void voiceRef.current?.unlockAudio()}
          >
            <Volume2 size={12} /> Tap to hear opponent
          </button>
        )}

        {voicePeers.length > 0 && (
          <div className="voice-peer-row" style={{ marginTop: 6 }}>
            {voicePeers.map(p => {
              const speaking = p.is_self
                ? !muted && micLevel > 0.08
                : speakingPeers.includes(p.user_id)
              return (
                <span key={p.user_id} className={`voice-peer-pill ${speaking ? 'speaking' : ''}`}>
                  <span className="avatar-circle" style={{ width: 16, height: 16 }}>
                    {renderAvatar(p.avatar_url)}
                  </span>
                  <span>{p.is_self ? 'You' : p.display_name}</span>
                  {p.muted && <MicOff size={10} color="var(--danger)" />}
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* Opponent Messages Feed */}
      <div className="match-comm-messages" ref={listRef}>
        {messages.length === 0 ? (
          <div className="muted" style={{ textAlign: 'center', padding: '18px 8px', fontSize: 11.5 }}>
            Private chat with your opponent.
          </div>
        ) : (
          messages.map(m => (
            <div key={m.id} className={`comm-msg ${m.is_self ? 'self' : ''}`}>
              <div className={`comm-bubble ${m.kind === 'reaction' ? 'reaction' : ''}`} style={{ padding: '5px 8px' }}>
                <div className="comm-bubble-meta">
                  <span>{m.is_self ? 'You' : m.sender_name}</span>
                  <span>{formatClockTime(m.created_at)}</span>
                </div>
                <p style={{ fontSize: 12 }}>{m.body}</p>
              </div>
            </div>
          ))
        )}
      </div>

      {chatError && (
        <div className="alert alert-error" style={{ margin: '4px 0', padding: '5px 8px', fontSize: 11 }}>
          {chatError}
        </div>
      )}

      {/* Quick Chips + Input */}
      <div className="match-comm-composer">
        <div className="comm-quick-chips" style={{ marginBottom: 5 }}>
          {MATCH_CHIPS.map(chip => (
            <button
              key={chip}
              type="button"
              className="comm-chip"
              style={{ fontSize: 10.5, padding: '2px 7px' }}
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
            style={{ minHeight: 34, fontSize: 12 }}
            maxLength={280}
            placeholder="Message opponent…"
            value={draft}
            onChange={e => setDraft(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            style={{ height: 34, width: 34, padding: 0, flexShrink: 0 }}
            disabled={sending || !draft.trim()}
            aria-label="Send opponent message"
          >
            <Send size={13} />
          </button>
        </form>
      </div>
    </div>
  )
}
