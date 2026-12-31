import { ArrowRight, Brain, Check, Lock, Play, Trophy, Users } from 'lucide-react'
import type { SessionBundle } from '../lib/api'

const LEVEL_THEMES = [
  'Naija Foundations',
  'Culture & Cities',
  'History & Leaders',
  'Geography & Heritage',
  'Civics & Economy',
  'Science & Innovation',
  'Pre-Colonial Empires',
  'Global Impact & Sports',
  'Constitutional Era',
  'Grandmaster Naija',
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
      <div className="section-header" style={{ marginBottom: 8 }}>
        <div>
          <span className="eyebrow">TRIVIA 9JA</span>
          <h1 className="h2-section" style={{ marginTop: 4 }}>
            Choose your arena.
          </h1>
        </div>
        <span className="pillar-tag emerald">ENGLISH · MORE LANGUAGES SOON</span>
      </div>

      <div className="mode-tabs-grid">
        <button
          type="button"
          className="mode-tile"
          onClick={() => onPlaySoloLevel(Math.min(current_level, 10))}
        >
          <div className="pillar-head" style={{ width: '100%' }}>
            <Brain size={20} color="var(--emerald-hi)" />
            <span className="pillar-tag emerald">2 MIN · 10 Qs</span>
          </div>
          <h3>Solo Mastery</h3>
          <p>Progress through 10 curated tiers of Nigerian knowledge. Score 6/10+ to unlock the next level.</p>
          <span style={{ color: 'var(--emerald-hi)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Continue Level {Math.min(current_level, 10)} <ArrowRight size={14} />
          </span>
        </button>

        <button type="button" className="mode-tile" onClick={onPlayCommunity}>
          <div className="pillar-head" style={{ width: '100%' }}>
            <Trophy size={20} color="var(--brass)" />
            <span className="pillar-tag brass">3 MIN · RANKED</span>
          </div>
          <h3>Community Ranked</h3>
          <p>Take on a randomized national sprint and claim your rank on the live Community leaderboard.</p>
          <span style={{ color: 'var(--brass-hi)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Start Ranked Sprint <ArrowRight size={14} />
          </span>
        </button>

        <button type="button" className="mode-tile" onClick={onPlayFriend}>
          <div className="pillar-head" style={{ width: '100%' }}>
            <Users size={20} color="var(--ink-2)" />
            <span className="pillar-tag">90 SEC · 1v1</span>
          </div>
          <h3>Play with a Friend</h3>
          <p>Share an invite link or QR code. Both players get identical questions—highest score wins +30 coins.</p>
          <span style={{ color: 'var(--ink)', fontWeight: 700, fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 'auto' }}>
            Open Private Lobby <ArrowRight size={14} />
          </span>
        </button>
      </div>

      {/* 10-Level Solo Mastery Path */}
      <section className="panel">
        <div className="section-header">
          <div>
            <span className="eyebrow">SOLO PROGRESSION</span>
            <h2 className="h3-card" style={{ marginTop: 4 }}>
              10 Levels of Nigerian Knowledge
            </h2>
          </div>
          <span className="muted" style={{ fontSize: 13, fontFamily: 'var(--font-mono)' }}>
            {levels_completed} / 10 COMPLETED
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
