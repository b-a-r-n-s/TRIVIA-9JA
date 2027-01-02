import { ArrowRight, Brain, Check, Lock, Play, Trophy, Users } from 'lucide-react'
import type { SessionBundle } from '../lib/api'

const LEVEL_THEMES = [
  'Street IQ & Viral Naija',
  'Football Fever',
  'Afrobeats & Nollywood',
  'Money, Hustle & Tech',
  'Lagos to Abuja',
  'Wild History & Twists',
  'Food, Slang & Chaos',
  'Naija Gone Global',
  'Rapid Brain Twisters',
  'Oga Boss Grandmaster',
]

export function TriviaHub({
  session,
  onPlaySoloLevel,
  onPlayCommunity,
  onPlayFriend,
}: {
  session: SessionBundle
  onPlaySoloLevel: (level: number) => void
  onPlayCommunity: () => void
  onPlayFriend: () => void
}) {
  const { current_level, levels_completed } = session.progress

  return (
    <div>
      <div className="section-header" style={{ marginBottom: 8, flexWrap: 'wrap' }}>
        <div>
          <span className="eyebrow">TRIVIA BLITZ</span>
          <h1 className="h2-section" style={{ marginTop: 4 }}>
            Pick a mode.
          </h1>
        </div>
        <span className="pillar-tag emerald">12s / Q · STREAK COMBOS</span>
      </div>

      <div className="mode-tabs-grid">
        <button
          type="button"
          className="mode-tile"
          onClick={() => onPlaySoloLevel(Math.min(current_level, 10))}
        >
          <div className="pillar-head" style={{ width: '100%' }}>
            <Brain size={20} color="var(--emerald-hi)" />
            <span className="pillar-tag emerald">12s FUSE · 10 Qs</span>
          </div>
          <h3>Solo Blitz</h3>
          <p>10 rapid-fire tiers from Afrobeats & football to brain twisters. Stack speed & streak multipliers.</p>
          <span style={{ color: 'var(--emerald-hi)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Level {Math.min(current_level, 10)} <ArrowRight size={14} />
          </span>
        </button>

        <button type="button" className="mode-tile" onClick={onPlayCommunity}>
          <div className="pillar-head" style={{ width: '100%' }}>
            <Trophy size={20} color="var(--brass)" />
            <span className="pillar-tag brass">RANKED BLITZ</span>
          </div>
          <h3>Community</h3>
          <p>10 fast-draw wildcards against the clock. Chain streaks and claim the leaderboard top spot.</p>
          <span style={{ color: 'var(--brass-hi)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Start Ranked <ArrowRight size={14} />
          </span>
        </button>

        <button type="button" className="mode-tile" onClick={onPlayFriend}>
          <div className="pillar-head" style={{ width: '100%' }}>
            <Users size={20} color="var(--ink-2)" />
            <span className="pillar-tag">90 SEC · 1v1</span>
          </div>
          <h3>Friend Match</h3>
          <p>Send a code or QR link. Same questions, 90 seconds—highest score takes +30 coins.</p>
          <span style={{ color: 'var(--ink)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Create or Join <ArrowRight size={14} />
          </span>
        </button>
      </div>

      {/* 10-Level Solo Mastery Path */}
      <section className="panel">
        <div className="section-header">
          <div>
            <span className="eyebrow">SOLO TIERS</span>
            <h2 className="h3-card" style={{ marginTop: 4 }}>
              10 Levels of Naija Blitz
            </h2>
          </div>
          <span className="muted" style={{ fontSize: 13, fontFamily: 'var(--font-mono)' }}>
            {levels_completed} / 10 CLEARED
          </span>
        </div>

        <div className="level-map-grid">
          {LEVEL_THEMES.map((title, idx) => {
            const level = idx + 1
            const completed = level <= levels_completed
            const isCurrent = level === current_level && !completed
            const unlocked = completed || level <= current_level

            return (
              <button
                key={level}
                type="button"
                disabled={!unlocked}
                className={`level-node ${completed ? 'completed' : isCurrent ? 'current' : 'locked'}`}
                onClick={() => onPlaySoloLevel(level)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span className="level-num">{level}</span>
                  {completed ? (
                    <Check size={16} color="var(--emerald-hi)" />
                  ) : isCurrent ? (
                    <Play size={15} color="var(--emerald-hi)" />
                  ) : (
                    <Lock size={14} color="var(--ink-muted)" />
                  )}
                </div>
                <div>
                  <b>{title}</b>
                  <small>{completed ? 'COMPLETED · REPLAY' : isCurrent ? 'PLAY NOW' : 'LOCKED'}</small>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </div>
  )
}
