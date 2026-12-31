// Clean synthesized Web Audio SFX for Trivia & Chess (no external asset files needed)

let audioCtx: AudioContext | null = null
let enabled = typeof window !== 'undefined' ? localStorage.getItem('trivia9ja.sound') !== 'off' : true

export function isSoundEnabled(): boolean {
  return enabled
}

export function setSoundEnabled(next: boolean): void {
  enabled = next
  if (typeof window !== 'undefined') {
    localStorage.setItem('trivia9ja.sound', next ? 'on' : 'off')
  }
}

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) audioCtx = new Ctor()
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08, delay = 0) {
  const ctx = getCtx()
  if (!ctx) return
  const now = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + duration + 0.02)
}

export const sfx = {
  click() {
    tone(520, 0.045, 'triangle', 0.04)
  },
  correct() {
    tone(523.25, 0.12, 'triangle', 0.08, 0)
    tone(659.25, 0.14, 'triangle', 0.08, 0.07)
    tone(783.99, 0.22, 'triangle', 0.09, 0.14)
  },
  wrong() {
    tone(220, 0.14, 'sawtooth', 0.05, 0)
    tone(175, 0.22, 'sawtooth', 0.05, 0.09)
  },
  hint() {
    tone(440, 0.09, 'sine', 0.06, 0)
    tone(660, 0.15, 'sine', 0.06, 0.06)
  },
  chessMove() {
    // Tactile wooden piece placement tap
    tone(185, 0.065, 'triangle', 0.11, 0)
    tone(320, 0.03, 'sine', 0.04, 0.005)
  },
  chessCapture() {
    tone(140, 0.09, 'sawtooth', 0.08, 0)
    tone(260, 0.055, 'triangle', 0.09, 0.015)
  },
  chessCheck() {
    tone(587.33, 0.11, 'triangle', 0.09, 0)
    tone(880, 0.18, 'triangle', 0.08, 0.08)
  },
  victory() {
    tone(523.25, 0.14, 'triangle', 0.09, 0)
    tone(659.25, 0.14, 'triangle', 0.09, 0.09)
    tone(783.99, 0.14, 'triangle', 0.09, 0.18)
    tone(1046.5, 0.34, 'triangle', 0.11, 0.27)
  },
}
