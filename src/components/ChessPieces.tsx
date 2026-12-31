import type { ReactNode } from 'react'

export const AVATARS: Array<{ id: string; label: string; bg: string; fg: string }> = [
  { id: 'slate', label: 'Graphite', bg: 'rgba(148, 163, 184, 0.16)', fg: 'currentColor' },
  { id: 'emerald', label: 'Emerald', bg: 'rgba(16, 185, 129, 0.18)', fg: '#24d68c' },
  { id: 'gold', label: 'Gold', bg: 'rgba(217, 167, 76, 0.18)', fg: '#e5ba6c' },
  { id: 'obsidian', label: 'Obsidian', bg: 'rgba(15, 23, 42, 0.55)', fg: '#e2e8f0' },
  { id: 'steel', label: 'Steel', bg: 'rgba(71, 85, 105, 0.25)', fg: '#cbd5e1' },
  { id: 'pine', label: 'Pine', bg: 'rgba(14, 126, 80, 0.24)', fg: '#6ee7b7' },
]

/** Standard minimalist human bust silhouette SVG */
export function HumanBustSvg({ color = 'currentColor' }: { color?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="62%"
      height="62%"
      fill={color}
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <circle cx="12" cy="8.2" r="4" />
      <path d="M4.2 20.4c.5-3.8 3.6-6.4 7.8-6.4s7.3 2.6 7.8 6.4a.8.8 0 0 1-.8.9H5a.8.8 0 0 1-.8-.9Z" />
    </svg>
  )
}

export function renderAvatar(avatarUrl?: string | null): ReactNode {
  if (avatarUrl && (avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('https://'))) {
    return <img src={avatarUrl} alt="" />
  }
  const presetId = avatarUrl?.startsWith('bust:') ? avatarUrl.slice(5) : null
  const preset = presetId ? AVATARS.find(a => a.id === presetId) : null
  if (preset) {
    return (
      <span
        style={{
          width: '100%',
          height: '100%',
          display: 'grid',
          placeItems: 'center',
          background: preset.bg,
          color: preset.fg,
        }}
      >
        <HumanBustSvg color={preset.fg} />
      </span>
    )
  }
  return <HumanBustSvg />
}

/**
 * Crisp Staunton-style SVG chess pieces (standard 45x45 coordinate space).
 */
export function ChessPieceSvg({
  type,
  color,
  className = 'chess-piece-svg',
}: {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
  color: 'w' | 'b'
  className?: string
}) {
  const fill = color === 'w' ? '#fbf8f1' : '#1b201d'
  const stroke = color === 'w' ? '#1c2420' : '#f0eadb'
  const detailStroke = color === 'w' ? '#1c2420' : '#d9d1bf'

  const pieces: Record<string, ReactNode> = {
    p: (
      <path
        d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    ),
    r: (
      <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
        <path d="M34 14l-3 3H14l-3-3" />
        <path d="M31 17v12.5H14V17" />
        <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
        <path d="M11 14h23" fill="none" stroke={detailStroke} strokeWidth="1.2" />
      </g>
    ),
    n: (
      <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
        <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
        <circle cx="15" cy="15.5" r="1.2" fill={detailStroke} stroke="none" />
      </g>
    ),
    b: (
      <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
        <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
        <circle cx="22.5" cy="8" r="2.5" />
        <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke={detailStroke} strokeWidth="1.4" />
      </g>
    ),
    q: (
      <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="6" cy="12" r="2.3" />
        <circle cx="14" cy="9" r="2.3" />
        <circle cx="22.5" cy="8" r="2.3" />
        <circle cx="31" cy="9" r="2.3" />
        <circle cx="39" cy="12" r="2.3" />
        <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" />
        <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
        <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke={detailStroke} strokeWidth="1.3" />
      </g>
    ),
    k: (
      <g fill={fill} stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22.5 11.63V6M20 8h5" fill="none" stroke={stroke} strokeWidth="1.9" />
        <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
        <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
        <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke={detailStroke} strokeWidth="1.3" />
      </g>
    ),
  }

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      {pieces[type]}
    </svg>
  )
}
