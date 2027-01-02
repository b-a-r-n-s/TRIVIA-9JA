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
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.relay.metered.ca:80' },
    {
      urls: [
        'turn:openrelay.metered.ca:80',
        'turn:openrelay.metered.ca:443',
        'turn:openrelay.metered.ca:443?transport=tcp',
        'turns:openrelay.metered.ca:443?transport=tcp',
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ]
}

/**
 * Full-Duplex WebRTC Voice Session backed by Neon Postgres signaling + TURN relays.
 * - Multi-provider STUN + Metered OpenRelay TURN so mobile CGNAT/4G/5G passes audio reliably
 * - Strict hardware DSP constraints (AEC + NS + AGC + highpass) on raw mic track
 * - Close-Range (<1m) Echo-Guard Mode: caps remote volume at 0.52 + half-duplex auto-gate (260ms hang)
 * - Automatic feedback loop guard in standard mode ducks volume and notifies UI
 * - Pending ICE queue, glare rollback, peer reconciliation, ICE restart, autoplay unlock
 */
export class WebRtcVoiceSession {
  private roomId: string
  private selfId: string
  private localStream: MediaStream | null = null
  private peers = new Map<string, RTCPeerConnection>()
  private peerStartedAt = new Map<string, number>()
  private pendingIce = new Map<string, RTCIceCandidateInit[]>()
  private dataChannels = new Map<string, RTCDataChannel>()
  private audioEls = new Map<string, HTMLAudioElement>()
  private remoteAnalysers = new Map<string, { analyser: AnalyserNode; data: Uint8Array<ArrayBuffer> }>()
  private knownPeers: VoicePeer[] = []

  private pollTimer: number | null = null
  private pollInFlight = false
  private meterTimer: number | null = null
  private audioCtx: AudioContext | null = null
  private lastSignalId = 0
  private userMuted = false
  private commandPaused = false
  private closeRangeMode = false
  private echoGated = false
  private lastRemoteVoiceAt = 0
  private feedbackOverlapMs = 0
  private duckUntilMs = 0
  private closed = false
  private currentPollMs = 500
  private unlockListenerAttached = false
  private audioBlocked = false
  private lastSpeakingKey = ''

  private onStatus: (status: VoiceStatus, note?: string) => void
  private onPeers: (peers: VoicePeer[]) => void
  private onMicLevel: (level: number) => void
  private onP2pEvent?: (ev: P2pEvent) => void
  private onAudioBlocked?: (blocked: boolean) => void
  private onSpeakingPeers?: (peerIds: string[]) => void
  private onEchoWarning?: (active: boolean) => void

  constructor(opts: {
    roomId: string
    selfId: string
    closeRangeMode?: boolean
    onStatus: (status: VoiceStatus, note?: string) => void
    onPeers: (peers: VoicePeer[]) => void
    onMicLevel: (level: number) => void
    onP2pEvent?: (ev: P2pEvent) => void
    onAudioBlocked?: (blocked: boolean) => void
    onSpeakingPeers?: (peerIds: string[]) => void
    onEchoWarning?: (active: boolean) => void
  }) {
    this.roomId = opts.roomId
    this.selfId = opts.selfId
    this.closeRangeMode = Boolean(opts.closeRangeMode)
    this.onStatus = opts.onStatus
    this.onPeers = opts.onPeers
    this.onMicLevel = opts.onMicLevel
    this.onP2pEvent = opts.onP2pEvent
    this.onAudioBlocked = opts.onAudioBlocked
    this.onSpeakingPeers = opts.onSpeakingPeers
    this.onEchoWarning = opts.onEchoWarning
  }

  getRoomId(): string {
    return this.roomId
  }

  private getTargetRemoteVolume(): number {
    if (this.closeRangeMode) return 0.52
    if (Date.now() < this.duckUntilMs) return 0.55
    return 0.92
  }

  private applyRemoteVolumes() {
    const vol = this.getTargetRemoteVolume()
    this.audioEls.forEach(el => {
      el.volume = vol
    })
  }

  setCloseRangeMode(enabled: boolean) {
    this.closeRangeMode = enabled
    if (!enabled) {
      this.echoGated = false
    } else {
      this.onEchoWarning?.(false)
    }
    this.applyRemoteVolumes()
    this.applyTrackMuteState()
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    try {
      if (!this.audioCtx) {
        const Ctor = window.AudioContext || (window as any).webkitAudioContext
        if (!Ctor) return null
        this.audioCtx = new Ctor()
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {})
      }
      return this.audioCtx
    } catch {
      return null
    }
  }

  private onGestureUnlock = () => {
    void this.unlockAudio()
  }

  private setAudioBlockedState(blocked: boolean) {
    if (this.audioBlocked === blocked) return
    this.audioBlocked = blocked
    this.onAudioBlocked?.(blocked)
    if (blocked && !this.unlockListenerAttached && typeof window !== 'undefined') {
      this.unlockListenerAttached = true
      window.addEventListener('pointerdown', this.onGestureUnlock, { passive: true })
    } else if (!blocked && this.unlockListenerAttached && typeof window !== 'undefined') {
      this.unlockListenerAttached = false
      window.removeEventListener('pointerdown', this.onGestureUnlock)
    }
  }

  async unlockAudio(): Promise<void> {
    this.ensureAudioContext()
    let anyBlocked = false
    const vol = this.getTargetRemoteVolume()
    const entries = Array.from(this.audioEls.values())
    for (const el of entries) {
      try {
        el.muted = false
        el.volume = vol
        await el.play()
      } catch {
        anyBlocked = true
      }
    }
    this.setAudioBlockedState(anyBlocked)
  }

  private reportLinkStatus() {
    if (this.closed) return
    const otherPeers = this.knownPeers.filter(p => p.user_id !== this.selfId)
    if (otherPeers.length === 0) {
      this.onStatus('connected', 'Waiting for others to join…')
      return
    }
    let connectedCount = 0
    let reconnecting = false
    this.peers.forEach(pc => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        connectedCount += 1
      } else if (pc.iceConnectionState === 'disconnected' || pc.iceConnectionState === 'failed') {
        reconnecting = true
      }
    })
    if (connectedCount > 0) {
      this.onStatus(
        'connected',
        `${this.closeRangeMode ? '<1m Guard · ' : ''}Audio live (${connectedCount})`,
      )
    } else if (reconnecting) {
      this.onStatus('connecting', 'Reconnecting audio…')
    } else {
      this.onStatus('connecting', 'Connecting audio…')
    }
  }

  private reschedulePoll(ms: number) {
    if (this.closed || (this.pollTimer !== null && this.currentPollMs === ms)) return
    this.currentPollMs = ms
    if (this.pollTimer !== null) window.clearInterval(this.pollTimer)
    this.pollTimer = window.setInterval(() => void this.poll(), ms)
  }

  private updatePollCadence() {
    const otherCount = this.knownPeers.filter(p => p.user_id !== this.selfId).length
    if (otherCount === 0) {
      this.reschedulePoll(1100)
      return
    }
    let allConnected = this.peers.size >= otherCount
    this.peers.forEach(pc => {
      if (pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed') {
        allConnected = false
      }
    })
    this.reschedulePoll(allConnected ? 1200 : 500)
  }

  async join(): Promise<void> {
    if (this.closed) return
    this.ensureAudioContext()

    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      this.onStatus('error', 'Voice calls require HTTPS and a modern browser with WebRTC.')
      return
    }

    this.onStatus('connecting', 'Requesting microphone…')
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 48000 },
          ...({
            googEchoCancellation: true,
            googAutoGainControl: true,
            googNoiseSuppression: true,
            googHighpassFilter: true,
            googTypingNoiseDetection: true,
          } as any),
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

    this.startAudioMeters()

    try {
      const joined = await api.rtcAction(this.roomId, { action: 'join', muted: this.userMuted })
      if (joined.last_signal_id) this.lastSignalId = joined.last_signal_id
      const peerList = joined.voice_peers || []
      this.knownPeers = peerList
      this.onPeers(peerList)
      this.reportLinkStatus()

      for (const p of peerList) {
        if (p.user_id !== this.selfId && this.selfId < p.user_id) {
          void this.ensurePeer(p.user_id, true)
        }
      }

      if (Array.isArray(joined.signals) && joined.signals.length > 0) {
        await this.processSignals(joined.signals)
      }

      this.currentPollMs = peerList.length > 1 ? 500 : 1000
      this.pollTimer = window.setInterval(() => void this.poll(), this.currentPollMs)
    } catch (err) {
      this.cleanupMedia()
      this.onStatus('error', err instanceof Error ? err.message : 'Could not join voice room.')
    }
  }

  private startAudioMeters() {
    if (!this.localStream || typeof window === 'undefined') return
    try {
      const ctx = this.ensureAudioContext()
      if (!ctx) return
      const source = ctx.createMediaStreamSource(this.localStream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)
      const localData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))

      const stepMs = 80
      this.meterTimer = window.setInterval(() => {
        const now = Date.now()
        let localRms = 0
        if (this.userMuted || this.commandPaused || this.echoGated) {
          this.onMicLevel(0)
        } else {
          analyser.getByteTimeDomainData(localData)
          let sum = 0
          for (let i = 0; i < localData.length; i++) {
            const v = (localData[i] - 128) / 128
            sum += v * v
          }
          localRms = Math.sqrt(sum / localData.length)
          this.onMicLevel(Math.min(1, localRms * 5.5))
        }

        // Measure remote speakers for UI glow + close-range (<1m) echo guard
        let maxRemoteRms = 0
        const speaking: string[] = []
        this.remoteAnalysers.forEach(({ analyser: ra, data }, pid) => {
          ra.getByteTimeDomainData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128
            sum += v * v
          }
          const rms = Math.sqrt(sum / data.length)
          if (rms > maxRemoteRms) maxRemoteRms = rms
          if (rms > 0.032) speaking.push(pid)
        })

        if (this.onSpeakingPeers) {
          const key = speaking.sort().join(',')
          if (key !== this.lastSpeakingKey) {
            this.lastSpeakingKey = key
            this.onSpeakingPeers(speaking)
          }
        }

        if (this.closeRangeMode) {
          // Half-duplex smart auto-gate: mutes outbound mic while remote speaker plays (260ms hang)
          if (maxRemoteRms > 0.025) {
            this.lastRemoteVoiceAt = now
            if (!this.echoGated) {
              this.echoGated = true
              this.applyTrackMuteState()
            }
          } else if (this.echoGated && now - this.lastRemoteVoiceAt > 260) {
            this.echoGated = false
            this.applyTrackMuteState()
          }
        } else {
          // Automatic feedback loop guard in standard full-duplex mode
          if (localRms > 0.14 && maxRemoteRms > 0.12) {
            this.feedbackOverlapMs += stepMs
            if (this.feedbackOverlapMs >= 550) {
              this.duckUntilMs = now + 2500
              this.applyRemoteVolumes()
              this.onEchoWarning?.(true)
              this.feedbackOverlapMs = 0
            }
          } else {
            this.feedbackOverlapMs = Math.max(0, this.feedbackOverlapMs - stepMs)
          }
          if (this.duckUntilMs > 0 && now >= this.duckUntilMs) {
            this.duckUntilMs = 0
            this.applyRemoteVolumes()
          }
        }
      }, stepMs)
    } catch {}
  }

  private attachRemoteAnalyser(peerId: string, stream: MediaStream) {
    try {
      const ctx = this.ensureAudioContext()
      if (!ctx) return
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      this.remoteAnalysers.set(peerId, {
        analyser,
        data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      })
    } catch {}
  }

  private applyTrackMuteState() {
    if (!this.localStream) return
    const enabled = !this.userMuted && !this.commandPaused && !this.echoGated
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = enabled
    }
  }

  setMuted(muted: boolean) {
    this.userMuted = muted
    this.applyTrackMuteState()
    void api.rtcAction(this.roomId, { action: 'mute', muted }).catch(() => {})
  }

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

  private async flushPendingIce(peerId: string, pc: RTCPeerConnection) {
    const queued = this.pendingIce.get(peerId)
    if (!queued || queued.length === 0 || !pc.remoteDescription) return
    this.pendingIce.delete(peerId)
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate))
      } catch {}
    }
  }

  private async restartIce(peerId: string, pc: RTCPeerConnection) {
    if (this.closed || this.selfId >= peerId) return
    if (pc.signalingState !== 'stable') return
    try {
      this.peerStartedAt.set(peerId, Date.now())
      const offer = await pc.createOffer({ iceRestart: true })
      await pc.setLocalDescription(offer)
      await api.rtcAction(this.roomId, {
        action: 'signal',
        target_id: peerId,
        kind: 'offer',
        payload: { sdp: pc.localDescription?.toJSON() },
      })
    } catch {}
  }

  private async ensurePeer(peerId: string, initiateOffer: boolean): Promise<RTCPeerConnection> {
    const existing = this.peers.get(peerId)
    if (existing && existing.connectionState !== 'failed' && existing.connectionState !== 'closed') {
      return existing
    }
    if (existing) {
      this.closePeer(peerId)
    }

    const pc = new RTCPeerConnection({
      iceServers: getIceServers(),
      iceCandidatePoolSize: 6,
      bundlePolicy: 'max-bundle',
    })
    this.peers.set(peerId, pc)
    this.peerStartedAt.set(peerId, Date.now())

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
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
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track])
      let audio = this.audioEls.get(peerId)
      if (!audio) {
        audio = document.createElement('audio')
        audio.autoplay = true
        audio.muted = false
        audio.volume = this.getTargetRemoteVolume()
        audio.setAttribute('playsinline', '')
        audio.setAttribute('autoplay', '')
        ;(audio as any).playsInline = true
        audio.style.display = 'none'
        document.body.appendChild(audio)
        this.audioEls.set(peerId, audio)
      }
      audio.srcObject = stream
      audio.volume = this.getTargetRemoteVolume()
      this.attachRemoteAnalyser(peerId, stream)
      void audio
        .play()
        .then(() => {
          this.setAudioBlockedState(false)
        })
        .catch(() => {
          this.setAudioBlockedState(true)
        })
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

    pc.oniceconnectionstatechange = () => {
      this.reportLinkStatus()
      this.updatePollCadence()
      if (pc.iceConnectionState === 'failed') {
        void this.restartIce(peerId, pc)
      }
    }

    pc.onconnectionstatechange = () => {
      this.reportLinkStatus()
      this.updatePollCadence()
      if (pc.connectionState === 'closed') {
        this.closePeer(peerId)
      }
    }

    if (initiateOffer) {
      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: true })
        await pc.setLocalDescription(offer)
        await api.rtcAction(this.roomId, {
          action: 'signal',
          target_id: peerId,
          kind: 'offer',
          payload: { sdp: pc.localDescription?.toJSON() },
        })
      } catch {}
    }

    this.reportLinkStatus()
    this.updatePollCadence()
    return pc
  }

  private async processSignals(
    signals: Array<{
      id: number
      sender_id: string
      kind: 'join' | 'leave' | 'offer' | 'answer' | 'ice'
      payload?: any
    }>,
  ) {
    for (const sig of signals) {
      if (sig.kind === 'join') {
        if (sig.sender_id !== this.selfId) {
          const existing = this.peers.get(sig.sender_id)
          if (existing && (existing.iceConnectionState === 'failed' || existing.iceConnectionState === 'disconnected')) {
            this.closePeer(sig.sender_id)
          }
          await this.ensurePeer(sig.sender_id, this.selfId < sig.sender_id)
        }
      } else if (sig.kind === 'leave') {
        this.closePeer(sig.sender_id)
      } else if (sig.kind === 'offer' && sig.payload?.sdp) {
        const pc = await this.ensurePeer(sig.sender_id, false)
        const polite = this.selfId > sig.sender_id
        try {
          if (pc.signalingState !== 'stable') {
            if (!polite) continue
            await pc.setLocalDescription({ type: 'rollback' })
          }
          await pc.setRemoteDescription(new RTCSessionDescription(sig.payload.sdp))
          await this.flushPendingIce(sig.sender_id, pc)
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          await api.rtcAction(this.roomId, {
            action: 'signal',
            target_id: sig.sender_id,
            kind: 'answer',
            payload: { sdp: pc.localDescription?.toJSON() },
          })
        } catch {}
      } else if (sig.kind === 'answer' && sig.payload?.sdp) {
        const pc = this.peers.get(sig.sender_id)
        if (pc && pc.signalingState === 'have-local-offer') {
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload.sdp))
            await this.flushPendingIce(sig.sender_id, pc)
          } catch {}
        }
      } else if (sig.kind === 'ice' && sig.payload?.candidate) {
        const pc = this.peers.get(sig.sender_id)
        if (!pc || !pc.remoteDescription) {
          const list = this.pendingIce.get(sig.sender_id) ?? []
          list.push(sig.payload.candidate)
          this.pendingIce.set(sig.sender_id, list)
        } else {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(sig.payload.candidate))
          } catch {}
        }
      }
    }
  }

  private async poll() {
    if (this.closed || this.pollInFlight) return
    this.pollInFlight = true
    try {
      const res = await api.rtcPoll(this.roomId, this.lastSignalId, true)
      if (this.closed) return
      this.lastSignalId = Math.max(this.lastSignalId, res.last_signal_id)
      this.knownPeers = res.voice_peers
      this.onPeers(res.voice_peers)

      const activeIds = new Set(res.voice_peers.map(p => p.user_id))
      for (const peerId of Array.from(this.peers.keys())) {
        if (!activeIds.has(peerId)) this.closePeer(peerId)
      }

      for (const p of res.voice_peers) {
        if (p.user_id === this.selfId) continue
        const existing = this.peers.get(p.user_id)
        if (!existing && this.selfId < p.user_id) {
          void this.ensurePeer(p.user_id, true)
        } else if (existing && this.selfId < p.user_id) {
          const startedAt = this.peerStartedAt.get(p.user_id) ?? 0
          const stuck =
            (existing.iceConnectionState === 'new' ||
              existing.iceConnectionState === 'checking' ||
              existing.iceConnectionState === 'disconnected') &&
            Date.now() - startedAt > 8000
          if (stuck) {
            void this.restartIce(p.user_id, existing)
          }
        }
      }

      if (res.signals.length > 0) {
        await this.processSignals(res.signals)
      }

      this.reportLinkStatus()
      this.updatePollCadence()
    } catch {} finally {
      this.pollInFlight = false
    }
  }

  private closePeer(peerId: string) {
    this.pendingIce.delete(peerId)
    this.peerStartedAt.delete(peerId)
    this.remoteAnalysers.delete(peerId)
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
    if (this.unlockListenerAttached && typeof window !== 'undefined') {
      this.unlockListenerAttached = false
      window.removeEventListener('pointerdown', this.onGestureUnlock)
    }
    this.remoteAnalysers.clear()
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
    this.setAudioBlockedState(false)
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
