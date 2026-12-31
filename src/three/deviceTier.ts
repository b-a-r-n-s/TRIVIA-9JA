export type RenderTier = 'high' | 'lite' | 'css'

const STORAGE_KEY = 'trivia9ja.renderTier'

export function supportsWebGL(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    )
  } catch {
    return false
  }
}

export function detectOptimalTier(): RenderTier {
  if (typeof window === 'undefined') return 'css'

  const saved = localStorage.getItem(STORAGE_KEY) as RenderTier | null
  if (saved === 'high' || saved === 'lite' || saved === 'css') {
    if (saved !== 'css' && !supportsWebGL()) return 'css'
    return saved
  }

  if (!supportsWebGL()) return 'css'
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'css'

  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory || 4
  const isSmallMobile = window.innerWidth < 640

  if (cores <= 2 || mem <= 2) return 'css'
  if (isSmallMobile || cores <= 4 || mem <= 4) return 'lite'
  return 'high'
}

export function saveRenderTier(tier: RenderTier): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, tier)
  }
}

export function nextRenderTier(current: RenderTier): RenderTier {
  if (current === 'high') return 'lite'
  if (current === 'lite') return 'css'
  return supportsWebGL() ? 'high' : 'css'
}
