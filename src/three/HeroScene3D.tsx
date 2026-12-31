import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  createThemeMaterials,
  disposeThemeMaterials,
  getPieceGeometries,
  type PieceType,
  type VisualTheme,
} from './chessGeometry'
import type { RenderTier } from './deviceTier'

/**
 * Full-bleed interactive 3D hero diorama:
 * - Spatial Obsidian (Dark): floating obsidian/brass board, glossy black & brushed-gold pieces, levitating emerald prism
 * - Kinetic Ceramic (Light): sunlit alabaster plinth, sculpted ceramic ivory & forest-emerald pieces, architectural monolith
 * - Automatically falls back to pure CSS 3D isometric diorama when tier === 'css'.
 */
export function HeroScene3D({
  theme,
  tier,
  onSelectTrivia,
  onSelectChess,
}: {
  theme: VisualTheme
  tier: RenderTier
  onSelectTrivia?: () => void
  onSelectChess?: () => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (tier === 'css') return
    const container = hostRef.current
    if (!container) return

    const lite = tier === 'lite'
    const scene = new THREE.Scene()

    const width = container.clientWidth || 640
    const height = container.clientHeight || 500
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100)
    camera.position.set(6.4, 5.9, 7.6)
    camera.lookAt(0, 0.55, 0)

    const renderer = new THREE.WebGLRenderer({
      antialias: !lite,
      alpha: true,
      powerPreference: lite ? 'low-power' : 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.15 : 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = theme === 'dark' ? 1.15 : 1.05
    if (!lite) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
    }
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // Studio Lighting tailored to Obsidian vs Ceramic Daylight
    const ambient = new THREE.AmbientLight(
      theme === 'dark' ? 0xd9f2e6 : 0xfffaf0,
      theme === 'dark' ? 0.65 : 1.25,
    )
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight(
      theme === 'dark' ? 0xffe4b0 : 0xfff9ec,
      theme === 'dark' ? 2.1 : 1.9,
    )
    keyLight.position.set(6, 11, 7)
    if (!lite) {
      keyLight.castShadow = true
      keyLight.shadow.mapSize.set(1024, 1024)
      keyLight.shadow.bias = -0.0005
    }
    scene.add(keyLight)

    const rimLight = new THREE.PointLight(
      theme === 'dark' ? 0x1ee296 : 0x8ccfb0,
      theme === 'dark' ? 16 : 6,
      20,
    )
    rimLight.position.set(-4.5, 4.2, -3.2)
    scene.add(rimLight)

    const warmRim = new THREE.PointLight(
      theme === 'dark' ? 0xf5b947 : 0xffe6ba,
      theme === 'dark' ? 10 : 5,
      18,
    )
    warmRim.position.set(5, 2.2, 4.5)
    scene.add(warmRim)

    const mats = createThemeMaterials(theme, lite)
    const geoms = getPieceGeometries(lite)

    // Root floating diorama group
    const root = new THREE.Group()
    root.rotation.y = -Math.PI * 0.14
    scene.add(root)

    // 1. Sculpted 6x6 architectural showcase board slab
    const gridN = 6
    const sqSize = 0.78
    const boardSpan = gridN * sqSize
    const frameGeo = new THREE.BoxGeometry(boardSpan + 0.52, 0.3, boardSpan + 0.52)
    const frameMesh = new THREE.Mesh(frameGeo, mats.boardFrame)
    frameMesh.position.y = -0.17
    if (!lite) {
      frameMesh.receiveShadow = true
      frameMesh.castShadow = true
    }
    root.add(frameMesh)

    // Delicate brass trim inlay around board perimeter
    const trimGeo = new THREE.BoxGeometry(boardSpan + 0.14, 0.04, boardSpan + 0.14)
    const trimMesh = new THREE.Mesh(trimGeo, mats.boardTrim)
    trimMesh.position.y = -0.005
    root.add(trimMesh)

    // 36 board squares (instanced-feel lightweight boxes)
    const sqGeo = new THREE.BoxGeometry(sqSize - 0.015, 0.06, sqSize - 0.015)
    const offset = ((gridN - 1) * sqSize) / 2
    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        const isDark = (r + c) % 2 === 1
        const sq = new THREE.Mesh(sqGeo, isDark ? mats.darkSquare : mats.lightSquare)
        sq.position.set(c * sqSize - offset, 0.01, r * sqSize - offset)
        if (!lite) sq.receiveShadow = true
        root.add(sq)
      }
    }

    // 2. Sculpted showcase chess pieces resting on the board
    const showcasePieces: Array<{ type: PieceType; color: 'w' | 'b'; c: number; r: number; rotY?: number }> = [
      { type: 'k', color: 'b', c: 1, r: 2 },
      { type: 'r', color: 'b', c: 1, r: 0 },
      { type: 'b', color: 'b', c: 2, r: 3 },
      { type: 'n', color: 'w', c: 4, r: 1, rotY: -Math.PI * 0.65 },
      { type: 'q', color: 'w', c: 4, r: 4 },
      { type: 'p', color: 'w', c: 3, r: 4 },
    ]

    const pieceMeshes: THREE.Mesh[] = []
    for (const p of showcasePieces) {
      const m = new THREE.Mesh(geoms[p.type], p.color === 'w' ? mats.whitePiece : mats.blackPiece)
      m.scale.setScalar(0.95)
      m.position.set(p.c * sqSize - offset, 0.04, p.r * sqSize - offset)
      if (p.rotY) m.rotation.y = p.rotY
      if (!lite) {
        m.castShadow = true
        m.receiveShadow = true
      }
      root.add(m)
      pieceMeshes.push(m)
    }

    // 3. Centerpiece levitating Emerald Trivia Crystal (Dark) / Sculpted Monolith (Light)
    const crystalGeo =
      theme === 'dark'
        ? new THREE.OctahedronGeometry(0.88, 0)
        : new THREE.OctahedronGeometry(0.76, 0)
    crystalGeo.scale(0.78, 1.38, 0.78)
    const crystal = new THREE.Mesh(crystalGeo, mats.crystal)
    crystal.position.set(0.05, 1.55, -0.05)
    if (!lite) crystal.castShadow = true
    root.add(crystal)

    // Delicate orbital halo ring
    const ringGeo = new THREE.TorusGeometry(2.35, 0.014, 10, lite ? 48 : 80)
    const ringMat = new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? 0x26d18c : 0x176e4a,
      transparent: true,
      opacity: theme === 'dark' ? 0.28 : 0.16,
    })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = Math.PI / 2 - 0.18
    ring.position.y = 0.55
    root.add(ring)

    // Floating micro-gems (5 lightweight polyhedra)
    const gemGeo = new THREE.OctahedronGeometry(0.11, 0)
    const gemNodes: Array<{ mesh: THREE.Mesh; radius: number; speed: number; angle: number; y: number }> = []
    for (let i = 0; i < (lite ? 3 : 6); i++) {
      const mesh = new THREE.Mesh(gemGeo, i % 2 === 0 ? mats.boardTrim : mats.crystal)
      const angle = (i / 6) * Math.PI * 2
      const radius = 2.4 + (i % 3) * 0.45
      const y = 0.45 + (i % 3) * 0.55
      mesh.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius)
      root.add(mesh)
      gemNodes.push({ mesh, radius, speed: 0.22 + i * 0.05, angle, y })
    }

    // Pointer parallax & gentle drag-rotate
    let targetRotX = 0
    let targetRotY = -Math.PI * 0.14
    let isDragging = false
    let prevX = 0

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2
      if (isDragging) {
        targetRotY += (e.clientX - prevX) * 0.008
        prevX = e.clientX
      } else {
        targetRotX = ny * 0.1
        targetRotY = -Math.PI * 0.14 + nx * 0.22
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      prevX = e.clientX
    }
    const onPointerUp = () => {
      isDragging = false
    }

    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 640
      const h = container.clientHeight || 500
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    let rafId = 0
    const clock = new THREE.Clock()
    let paused = false

    const onVis = () => {
      paused = document.hidden
    }
    document.addEventListener('visibilitychange', onVis)

    const animate = () => {
      rafId = window.requestAnimationFrame(animate)
      if (paused) return
      const t = clock.getElapsedTime()

      root.rotation.x += (targetRotX - root.rotation.x) * 0.05
      root.rotation.y += (targetRotY - root.rotation.y) * 0.05
      root.position.y = Math.sin(t * 0.9) * 0.09

      crystal.position.y = 1.58 + Math.sin(t * 1.6) * 0.16
      crystal.rotation.y = t * 0.65

      ring.rotation.z = t * 0.14

      for (const g of gemNodes) {
        const a = g.angle + t * g.speed
        g.mesh.position.set(Math.cos(a) * g.radius, g.y + Math.sin(t * 1.3 + g.angle) * 0.14, Math.sin(a) * g.radius)
        g.mesh.rotation.y = t * 1.2
        g.mesh.rotation.x = t * 0.7
      }

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(rafId)
      document.removeEventListener('visibilitychange', onVis)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      resizeObserver.disconnect()

      frameGeo.dispose()
      trimGeo.dispose()
      sqGeo.dispose()
      crystalGeo.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      gemGeo.dispose()
      disposeThemeMaterials(mats)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [theme, tier])

  // Pure CSS 3D lightweight fallback for ultra-low-end devices or 2D mode
  if (tier === 'css') {
    return (
      <div className="hero-css3d-stage" aria-hidden="true">
        <div className="css3d-board-slab" onClick={onSelectChess}>
          {Array.from({ length: 16 }).map((_, idx) => {
            const r = Math.floor(idx / 4)
            const c = idx % 4
            return <span key={idx} className={`css3d-sq ${(r + c) % 2 === 1 ? 'dark' : ''}`} />
          })}
          <div className="css3d-crystal" onClick={e => { e.stopPropagation(); onSelectTrivia?.() }}>
            <span>9J</span>
          </div>
          <span className="css3d-piece p1">♔</span>
          <span className="css3d-piece p2">♞</span>
          <span className="css3d-piece p3">♛</span>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={hostRef}
      className="hero-webgl-canvas"
      role="img"
      aria-label="Interactive 3D Chessboard and Trivia Crystal diorama — drag to rotate"
    />
  )
}
