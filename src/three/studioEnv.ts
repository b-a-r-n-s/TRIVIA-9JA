import * as THREE from 'three'
import type { VisualTheme } from './chessGeometry'

/**
 * Generates a procedural HDR studio light-box environment map using PMREMGenerator.
 * Zero external HDRI downloads, instant crisp metallic/obsidian/glass reflections.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  theme: VisualTheme,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()

  const envScene = new THREE.Scene()
  envScene.background = new THREE.Color(theme === 'dark' ? 0x050806 : 0xf4f6f9)

  // Overhead studio softbox strip
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? new THREE.Color(2.4, 2.35, 2.15) : new THREE.Color(2.35, 2.4, 2.48),
      side: THREE.DoubleSide,
    }),
  )
  topBox.position.set(0, 9, 0)
  topBox.rotation.x = Math.PI / 2
  envScene.add(topBox)

  // Key studio softbox (right)
  const rightBox = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? new THREE.Color(3.0, 2.25, 1.15) : new THREE.Color(1.95, 2.02, 2.15),
      side: THREE.DoubleSide,
    }),
  )
  rightBox.position.set(10, 4, 4)
  rightBox.lookAt(0, 0, 0)
  envScene.add(rightBox)

  // Emerald rim accent softbox (left-back)
  const leftBox = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 8),
    new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? new THREE.Color(0.45, 2.6, 1.65) : new THREE.Color(1.35, 1.75, 1.62),
      side: THREE.DoubleSide,
    }),
  )
  leftBox.position.set(-10, 4.5, -5)
  leftBox.lookAt(0, 0, 0)
  envScene.add(leftBox)

  // Subtle front fill strip so dark silhouettes catch crisp front bevels
  const frontBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 5),
    new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? new THREE.Color(1.1, 1.25, 1.18) : new THREE.Color(1.75, 1.8, 1.88),
      side: THREE.DoubleSide,
    }),
  )
  frontBox.position.set(0, 3, 11)
  frontBox.lookAt(0, 0, 0)
  envScene.add(frontBox)

  const rt = pmrem.fromScene(envScene, 0.035)
  pmrem.dispose()
  envScene.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
      else obj.material.dispose()
    }
  })
  return rt.texture
}

/**
 * Generates a procedural veined marble / honed stone CanvasTexture (0 KB network cost).
 */
export function createMarbleTexture(
  baseHex: string,
  veinHex: string,
  accentHex: string,
  seed = 1,
): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, size, size)

  // Subtle tonal stone clouds
  let s = seed * 9301 + 49297
  const rand = () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }

  for (let i = 0; i < 16; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = 36 + rand() * 88
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r)
    grad.addColorStop(0, accentHex)
    grad.addColorStop(1, 'transparent')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }

  // Organic delicate marble veins
  ctx.strokeStyle = veinHex
  for (let v = 0; v < 7; v++) {
    ctx.beginPath()
    ctx.lineWidth = 0.6 + rand() * 1.4
    ctx.globalAlpha = 0.12 + rand() * 0.16
    let x = rand() * size
    let y = 0
    ctx.moveTo(x, y)
    for (let step = 0; step < 8; step++) {
      x += (rand() - 0.45) * 44
      y += size / 7
      ctx.quadraticCurveTo(x + (rand() - 0.5) * 20, y - 16, x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/**
 * Generates a procedural satin wood-grain CanvasTexture (for Classic Walnut boards).
 */
export function createWoodTexture(baseHex: string, grainHex: string, seed = 5): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, size, size)

  let s = seed * 7919 + 104729
  const rand = () => {
    s = (s * 7919 + 104729) % 233280
    return s / 233280
  }

  ctx.strokeStyle = grainHex
  for (let i = 0; i < 42; i++) {
    ctx.beginPath()
    ctx.lineWidth = 0.8 + rand() * 2.2
    ctx.globalAlpha = 0.1 + rand() * 0.16
    const baseY = (i / 42) * size
    ctx.moveTo(0, baseY)
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin(x * 0.03 + i * 0.4) * (2.5 + rand() * 2.5)
      ctx.lineTo(x, baseY + wave)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

/**
 * Generates an engraved metallic/graphite border coordinate decal for the 8x8 3D chessboard rim.
 */
export function createBoardRimTexture(
  theme: VisualTheme,
  custom?: { frameHex: string; borderLineColor: string; coordColor: string },
): THREE.CanvasTexture {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = custom ? custom.frameHex : theme === 'dark' ? '#0c110e' : '#e6ebf1'
  ctx.fillRect(0, 0, size, size)

  // Hairline metallic border around inner playing field
  const margin = 66
  ctx.strokeStyle = custom
    ? custom.borderLineColor
    : theme === 'dark'
      ? 'rgba(217, 167, 76, 0.58)'
      : 'rgba(51, 65, 85, 0.28)'
  ctx.lineWidth = 3
  ctx.strokeRect(margin - 10, margin - 10, size - (margin - 10) * 2, size - (margin - 10) * 2)

  // Engraved coordinates A-H and 1-8
  const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1']
  const innerSpan = size - margin * 2
  const step = innerSpan / 8

  ctx.fillStyle = custom
    ? custom.coordColor
    : theme === 'dark'
      ? 'rgba(217, 167, 76, 0.72)'
      : 'rgba(15, 23, 42, 0.62)'
  ctx.font = '700 22px "JetBrains Mono", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let i = 0; i < 8; i++) {
    const pos = margin + step * (i + 0.5)
    // Bottom & top files
    ctx.fillText(files[i], pos, size - 26)
    ctx.fillText(files[i], pos, 26)
    // Left & right ranks
    ctx.fillText(ranks[i], 26, pos)
    ctx.fillText(ranks[i], size - 26, pos)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/**
 * Generates a soft radial shadow/ambient-occlusion halo under the floating 3D board.
 */
export function createSoftShadowTexture(theme: VisualTheme): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2)
  if (theme === 'dark') {
    grad.addColorStop(0, 'rgba(19, 184, 116, 0.24)')
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.52)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  } else {
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.18)')
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.06)')
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)')
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(canvas)
  return tex
}
