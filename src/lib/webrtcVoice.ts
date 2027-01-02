import { api, type VoicePeer } from './api'

export type VoiceStatus = 'idle' | 'connecting' | 'connected' | 'error'

export type P2pEvent =
  | { type: 'chess_move_ping'; gameId: string }
  | { type: 'chat_ping'; roomId: string }

function getIceServers(): RTCIceServer[] {
  const custom = (import.meta as any).env?.VITE_ICE_SERVERS
  if (custom) {
    try {
      const parsed = JSON.parse(custom)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    } catch {}
  }
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ]
}

/**
 * Zero-API-key Full-Duplex WebRTC Voice Session backed by Neon Postgres signaling.
 * - Simultaneous two-way voice with AEC (echoCancellation), noiseSuppression, and autoGainControl
 * - Deterministic initiator rule (selfId < peerId) prevents offer collisions
 * - Includes pauseMicForVoiceCommand(bool) so mobile voice commands never fight WebRTC for the mic
 * - Attached RTCDataChannel delivers sub-40ms P2P move/chat pings when connected
 */
export class WebRtcVoiceSession {
  private roomId: string
  private selfId: string
  private localStream: MediaStream | null = null
  private peers = new Map<string, RTCPeerConnection>()
  private dataChannels = new Map<string, RTCDataChannel>()
  private audioEls = new Map<string, HTMLAudioElement>()
  private pollTimer: number | null = null
  private meterTimer: number | null = null
  private audioCtx: AudioContext | null = null
  private lastSignalId = 0
  private userMuted = false
  private commandPaused = false
  private closed = false

  private onStatus: (status: VoiceStatus, note?: string) => void
  private onPeers: (peers: VoicePeer[]) => void
  private onMicLevel: (level: number) => void
  private onP2pEvent?: (ev: P2pEvent) => void

  constructor(opts: {
    roomId: string
    selfId: string
    onStatus: (status: VoiceStatus, note?: string) => void
    onPeers: (peers: VoicePeer[]) => void
    onMicLevel: (level: number) => void
    onP2pEvent?: (ev: P2pEvent) => void
  }) {
    this.roomId = opts.roomId
    this.selfId = opts.selfId
    this.onStatus = opts.onStatus
    this.onPeers = opts.onPeers
    this.onMicLevel = opts.onMicLevel
    this.onP2pEvent = opts.onP2pEvent
  }

  async join(): Promise<void> {
    if (this.closed) return
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      this.onStatus('error', 'Voice calls require HTTPS and a modern browser with WebRTC.')
      return
    }

    this.onStatus('connecting', 'Requesting microphone…')
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
        video: false,
      })
    } catch {
      this.onStatus('error', 'Microphone access blocked. Allow mic permission and try again.')
      return
    }

    if (this.closed) {
      this.cleanupMedia()
      return
    }

    this.startMicMeter()

    try {
      const joined = await api.rtcAction(this.roomId, { action: 'join', muted: this.userMuted })
      if (joined.last_signal_id) this.lastSignalId = joined.last_signal_id
      const peerList = joined.voice_peers || []
      this.onPeers(peerList)
      this.onStatus('connected', 'Full-duplex voice live')

      // Initiate WebRTC offers with any peers already in the room where we are the deterministic initiator
      for (const p of peerList) {
        if (p.user_id !== this.selfId) {
          void this.ensurePeer(p.user_id, this.selfId < p.user_id)
        }
      }

      this.pollTimer = window.setInterval(() => void this.poll(), 1100)
    } catch (err) {
      this.cleanupMedia()
      this.onStatus('error', err instanceof Error ? err.message : 'Could not join voice room.')
    }
  }

  private startMicMeter() {
    if (!this.localStream || typeof window === 'undefined') return
    try {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext
      if (!Ctor) return
      const ctx = new Ctor()
      this.audioCtx = ctx
      const source = ctx.createMediaStreamSource(this.localStream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)

      this.meterTimer = window.setInterval(() => {
        if (this.userMuted || this.commandPaused) {
          this.onMicLevel(0)
          return
        }
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128
          sum += v * v
        }
        const rms = Math.sqrt(sum / data.length)
        this.onMicLevel(Math.min(1, rms * 5.5))
      }, 90)
    } catch {}
  }

  private applyTrackMuteState() {
    if (!this.localStream) return
    const enabled = !this.userMuted && !this.commandPaused
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = enabled
    }
  }

  setMuted(muted: boolean) {
    this.userMuted = muted
    this.applyTrackMuteState()
    void api.rtcAction(this.roomId, { action: 'mute', muted }).catch(() => {})
  }

  /**
   * Temporarily pauses outbound voice track while mobile SpeechRecognition captures a chess move,
   * preventing OS audio session fights on Android/iOS, then instantly resumes full-duplex chat.
   */
  pauseMicForVoiceCommand(paused: boolean) {
    this.commandPaused = paused
    this.applyTrackMuteState()
  }

  sendP2pEvent(ev: P2pEvent) {
    const raw = JSON.stringify(ev)
    this.dataChannels.forEach(dc => {
      if (dc.readyState === 'open') {
        try {
          dc.send(raw)
        } catch {}
      }
    })
  }

  private async ensurePeer(peerId: string, initiateOffer: boolean): Promise<RTCPeerConnection> {
    const existing = this.peers.get(peerId)
    if (existing && existing.connectionState !== 'failed' && existing.connectionState !== 'closed') {
      return existing
    }
    if (existing) {
      this.closePeer(peerId)
    }

    const pc = new RTCPeerConnection({ iceServers: getIceServers() })
    this.peers.set(peerId, pc)

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream)
      }
    }

    const wireDataChannel = (dc: RTCDataChannel) => {
      this.dataChannels.set(peerId, dc)
      dc.onmessage = event => {
        try {
          const parsed = JSON.parse(String(event.data)) as P2pEvent
          this.onP2pEvent?.(parsed)
        } catch {}
      }
    }

    if (initiateOffer) {
      wireDataChannel(pc.createDataChannel('trivia9ja-sync', { ordered: true }))
    } else {
      pc.ondatachannel = ev => wireDataChannel(ev.channel)
    }

    pc.ontrack = ev => {
      const stream = ev.streams[0]
      if (!stream) return
      let audio = this.audioEls.get(peerId)
      if (!audio) {
        audio = document.createElement('audio')
        audio.autoplay = true
        ;(audio as any).playsInline = true
        audio.style.display = 'none'
        document.body.appendChild(audio)
        this.audioEls.set(peerId, audio)
      }
      audio.srcObject = stream
      void audio.play().catch(() => {})
    }

    pc.onicecandidate = ev => {
      if (!ev.candidate || this.closed) return
      void api
        .rtcAction(this.roomId, {
          action: 'signal',
          target_id: peerId,
          kind: 'ice',
          payload: { candidate: ev.candidate.toJSON() },
        })
        .catch(() => {})
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId)
      }
    }

    if (initiateOffer) {
      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      await api.rtcAction(this.roomId, {
        action: 'signal',
        target_id: peerId,
        kind: 'offer',
        payload: { sdp: pc.localDescription?.toJSON() },
      })
    }

    return pc
  }

  private async poll() {
    if (this.closed) return
    try {
      const res = await api.rtcPoll(this.roomId, this.lastSignalId, true)
      if (this.closed) return
      this.lastSignalId = Math.max(this.lastSignalId, res.last_signal_id)
      this.onPeers(res.voice_peers)

      // Prune peers who left
      const activeIds = new Set(res.voice_peers.map(p => p.user_id))
      for (const peerId of Array.from(this.peers.keys())) {
        if (!activeIds.has(peerId)) this.closePeer(peerId)
      }

      for (const sig of res.signals) {
        if (sig.kind === 'join') {
          await this.ensurePeer(sig.sender_id, this.selfId < sig.sender_id)
        } else if (sig.kind === 'leave') {
          this.closePeer(sig.sender_id)
        } else if (sig.kind === 'offer' && sig.payload?.sdp) {
          const pc = await this.ensurePeer(sig.sender_id, false)
          await pc.setRemoteDescription(new RTCSessionDescription(sig.payload.sdp))
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          await api.rtcAction(this.roomId, {
            action: 'signal',
            target_id: sig.sender_id,
            kind: 'answer',
            payload: { sdp: pc.localDescription?.toJSON() },
          })
        } else if (sig.kind === 'answer' && sig.payload?.sdp) {
          const pc = this.peers.get(sig.sender_id)
          if (pc && pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload.sdp))
          }
        } else if (sig.kind === 'ice' && sig.payload?.candidate) {
          const pc = this.peers.get(sig.sender_id)
          if (pc) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(sig.payload.candidate))
            } catch {}
          }
        }
      }
    } catch {}
  }

  private closePeer(peerId: string) {
    const dc = this.dataChannels.get(peerId)
    if (dc) {
      try {
        dc.close()
      } catch {}
      this.dataChannels.delete(peerId)
    }
    const pc = this.peers.get(peerId)
    if (pc) {
      try {
        pc.close()
      } catch {}
      this.peers.delete(peerId)
    }
    const el = this.audioEls.get(peerId)
    if (el) {
      el.srcObject = null
      el.remove()
      this.audioEls.delete(peerId)
    }
  }

  private cleanupMedia() {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer)
      this.pollTimer = null
    }
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer)
      this.meterTimer = null
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {})
      this.audioCtx = null
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop())
      this.localStream = null
    }
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId)
    }
  }

  async leave(): Promise<void> {
    if (this.closed) return
    this.closed = true
    this.cleanupMedia()
    this.onMicLevel(0)
    this.onStatus('idle')
    await api.rtcAction(this.roomId, { action: 'leave' }).catch(() => {})
  }
}

// Lightweight global bridge so ChessBoard can pause outbound WebRTC mic briefly during mobile voice commands
// and receive instant P2P move pings!
let activeVoiceSession: WebRtcVoiceSession | null = null
const p2pListeners = new Set<(ev: P2pEvent) => void>()

export function setActiveVoiceSession(s: WebRtcVoiceSession | null) {
  activeVoiceSession = s
}

export function getActiveVoiceSession(): WebRtcVoiceSession | null {
  return activeVoiceSession
}

export function emitP2pEvent(ev: P2pEvent) {
  p2pListeners.forEach(fn => fn(ev))
}

export function subscribeP2pEvents(fn: (ev: P2pEvent) => void): () => void {
  p2pListeners.add(fn)
  return () => p2pListeners.delete(fn)
}
