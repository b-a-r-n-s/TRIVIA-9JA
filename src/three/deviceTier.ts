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

export function preferred3dTier(): RenderTier {
  if (!supportsWebGL()) return 'css'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency || 4
  const mem = nav.deviceMemory || 4
  const isSmallMobile = window.innerWidth < 768
  if (isSmallMobile || cores <= 4 || mem <= 4) return 'lite'
  return 'high'
}

export function detectOptimalTier(): RenderTier {
  if (typeof window === 'undefined') return 'css'

  const saved = localStorage.getItem(STORAGE_KEY) as RenderTier | null
  if (saved === 'high' || saved === 'lite' || saved === 'css') {
    if (saved !== 'css' && !supportsWebGL()) return 'css'
    return saved
  }

  if (!supportsWebGL()) return 'css'
  return preferred3dTier()
}

export function saveRenderTier(tier: RenderTier): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, tier)
  }
}

/** Clean 2-state toggle: 3D (auto-tuned high/lite for device) <-> 2D */
export function toggle2d3d(current: RenderTier): RenderTier {
  if (current === 'css') {
    return preferred3dTier()
  }
  return 'css'
}
