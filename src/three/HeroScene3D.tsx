import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  createThemeMaterials,
  disposeThemeMaterials,
  getPieceGeometries,
  type PieceType,
  type VisualTheme,
} from './chessGeometry'
import { createSoftShadowTexture, createStudioEnvironment } from './studioEnv'
import type { RenderTier } from './deviceTier'

/**
 * Full-viewport (100vw x 100svh) living 3D Hero Diorama with procedural HDR Studio Lighting,
 * veined marble board, museum-grade sculpted Staunton pieces, levitating cut-emerald crystal,
 * drifting ambient light motes, and zero box seams.
 */
export function HeroScene3D({
  theme,
  tier,
  dimmed = false,
  onSelectTrivia,
  onSelectChess,
}: {
  theme: VisualTheme
  tier: RenderTier
  dimmed?: boolean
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

    const width = container.clientWidth || window.innerWidth
    const height = container.clientHeight || window.innerHeight
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100)

    const renderer = new THREE.WebGLRenderer({
      antialias: !lite,
      alpha: true,
      powerPreference: lite ? 'low-power' : 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = theme === 'dark' ? 1.2 : 1.04
    if (!lite) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
    }
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // Procedural HDR Studio Environment Map (makes brushed gold, obsidian & glass gleam!)
    const envMap = createStudioEnvironment(renderer, theme)
    scene.environment = envMap

    // Balanced studio lighting + crisp key shadows
    const hemi = new THREE.HemisphereLight(
      theme === 'dark' ? 0xd9f2e6 : 0xfffcf5,
      theme === 'dark' ? 0x0a130e : 0xcfc4b0,
      theme === 'dark' ? 0.55 : 0.95,
    )
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(
      theme === 'dark' ? 0xffe8bd : 0xfffaf0,
      theme === 'dark' ? 2.2 : 1.85,
    )
    keyLight.position.set(6.5, 11, 6.5)
    if (!lite) {
      keyLight.castShadow = true
      keyLight.shadow.mapSize.set(1024, 1024)
      keyLight.shadow.camera.left = -5
      keyLight.shadow.camera.right = 5
      keyLight.shadow.camera.top = 5
      keyLight.shadow.camera.bottom = -5
      keyLight.shadow.bias = -0.0005
    }
    scene.add(keyLight)

    const emeraldRim = new THREE.PointLight(
      theme === 'dark' ? 0x20eb99 : 0x62b88f,
      theme === 'dark' ? 18 : 4,
      20,
    )
    emeraldRim.position.set(-4, 4, -3.5)
    scene.add(emeraldRim)

    const goldKicker = new THREE.PointLight(
      theme === 'dark' ? 0xf5bc51 : 0xffe4b8,
      theme === 'dark' ? 12 : 4,
      18,
    )
    goldKicker.position.set(5.5, 2.8, 4.5)
    scene.add(goldKicker)

    const mats = createThemeMaterials(theme, lite)
    const geoms = getPieceGeometries(lite)
    const shadowTex = createSoftShadowTexture(theme)

    const root = new THREE.Group()
    scene.add(root)

    // Grounded soft shadow / ambient glow disc underneath the floating slab
    const shadowPlaneGeo = new THREE.PlaneGeometry(8.5, 8.5)
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: theme === 'dark' ? 0.9 : 0.72,
    })
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat)
    shadowPlane.rotation.x = -Math.PI / 2
    shadowPlane.position.y = -0.82
    root.add(shadowPlane)

    // 1. Chamfered architectural marble board plinth (6x6 showcase)
    const gridN = 6
    const sqSize = 0.78
    const boardSpan = gridN * sqSize
    const frameGeo = new THREE.BoxGeometry(boardSpan + 0.56, 0.34, boardSpan + 0.56)
    const frameMesh = new THREE.Mesh(frameGeo, mats.boardFrame)
    frameMesh.position.y = -0.19
    if (!lite) {
      frameMesh.receiveShadow = true
      frameMesh.castShadow = true
    }
    root.add(frameMesh)

    const trimGeo = new THREE.BoxGeometry(boardSpan + 0.16, 0.045, boardSpan + 0.16)
    const trimMesh = new THREE.Mesh(trimGeo, mats.boardTrim)
    trimMesh.position.y = 0.002
    root.add(trimMesh)

    const sqGeo = new THREE.BoxGeometry(sqSize - 0.014, 0.06, sqSize - 0.014)
    const offset = ((gridN - 1) * sqSize) / 2
    for (let r = 0; r < gridN; r++) {
      for (let c = 0; c < gridN; c++) {
        const isDark = (r + c) % 2 === 1
        const sq = new THREE.Mesh(sqGeo, isDark ? mats.darkSquare : mats.lightSquare)
        sq.position.set(c * sqSize - offset, 0.015, r * sqSize - offset)
        if (!lite) sq.receiveShadow = true
        root.add(sq)
      }
    }

    // 2. Sculpted museum-grade Staunton showcase pieces
    const showcase: Array<{ type: PieceType; color: 'w' | 'b'; c: number; r: number; rotY?: number }> = [
      { type: 'k', color: 'b', c: 1, r: 2 },
      { type: 'r', color: 'b', c: 1, r: 0 },
      { type: 'b', color: 'b', c: 2, r: 3 },
      { type: 'n', color: 'w', c: 4, r: 1, rotY: -Math.PI * 0.65 },
      { type: 'q', color: 'w', c: 4, r: 4 },
      { type: 'p', color: 'w', c: 3, r: 4 },
    ]
    for (const p of showcase) {
      const mesh = new THREE.Mesh(geoms[p.type], p.color === 'w' ? mats.whitePiece : mats.blackPiece)
      mesh.scale.setScalar(0.96)
      mesh.position.set(p.c * sqSize - offset, 0.045, p.r * sqSize - offset)
      if (p.rotY) mesh.rotation.y = p.rotY
      if (!lite) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
      root.add(mesh)
    }

    // 3. Levitating cut-emerald glass crystal prism + delicate metallic orbital rings
    const crystalGeo = new THREE.OctahedronGeometry(0.92, 0)
    crystalGeo.scale(0.76, 1.44, 0.76)
    const crystal = new THREE.Mesh(crystalGeo, mats.crystal)
    crystal.position.set(0.05, 1.68, -0.05)
    if (!lite) crystal.castShadow = true
    root.add(crystal)

    // Wireframe gold edge highlight on the crystal so its cut facets razor-pop
    const crystalEdgesGeo = new THREE.EdgesGeometry(crystalGeo)
    const crystalEdgesMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x8effca : 0x0e4f34,
      transparent: true,
      opacity: theme === 'dark' ? 0.48 : 0.24,
    })
    const crystalEdges = new THREE.LineSegments(crystalEdgesGeo, crystalEdgesMat)
    crystal.add(crystalEdges)

    const ringGeo = new THREE.TorusGeometry(2.55, 0.012, 10, lite ? 48 : 96)
    const ringMat = new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? 0x2de298 : 0x176e4a,
      transparent: true,
      opacity: theme === 'dark' ? 0.32 : 0.18,
    })
    const ring1 = new THREE.Mesh(ringGeo, ringMat)
    ring1.rotation.x = Math.PI / 2 - 0.18
    ring1.position.y = 0.65
    root.add(ring1)

    const ring2Geo = new THREE.TorusGeometry(2.92, 0.008, 8, lite ? 48 : 96)
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: theme === 'dark' ? 0xe7c275 : 0xa97b28,
      transparent: true,
      opacity: theme === 'dark' ? 0.24 : 0.16,
    })
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat)
    ring2.rotation.x = Math.PI / 2 + 0.14
    ring2.rotation.y = 0.4
    ring2.position.y = 0.85
    root.add(ring2)

    // Drifting ambient gold/emerald studio dust motes
    const moteCount = lite ? 18 : 42
    const motePos = new Float32Array(moteCount * 3)
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 11
      motePos[i * 3 + 1] = Math.random() * 5.2 - 0.5
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 11
    }
    const moteGeo = new THREE.BufferGeometry()
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3))
    const moteMat = new THREE.PointsMaterial({
      color: theme === 'dark' ? 0xe9c475 : 0x176e4a,
      size: 0.055,
      transparent: true,
      opacity: theme === 'dark' ? 0.55 : 0.3,
    })
    const motes = new THREE.Points(moteGeo, moteMat)
    scene.add(motes)

    // Responsive camera framing: right-offset on wide desktop, upper-stage centered on portrait phones
    const applyCameraFraming = (w: number, h: number) => {
      const aspect = w / Math.max(h, 1)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      if (w >= 980) {
        camera.position.set(5.4, 5.5, 8.6)
        camera.lookAt(-1.65, 0.55, 0)
      } else {
        const zoom = aspect < 0.75 ? Math.min(1.52, 0.88 / Math.max(aspect, 0.45)) : 1.08
        camera.position.set(5.6 * zoom, 5.8 * zoom, 8.0 * zoom)
        // Look slightly below board center so diorama shifts into upper 45% of portrait screens
        camera.lookAt(0, -1.35, 0)
      }
    }
    applyCameraFraming(width, height)

    let targetRotX = 0
    let targetRotY = -Math.PI * 0.16
    let isDragging = false
    let prevX = 0

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(window.innerWidth, 1) - 0.5
      const ny = e.clientY / Math.max(window.innerHeight, 1) - 0.5
      if (isDragging) {
        targetRotY += (e.clientX - prevX) * 0.007
        prevX = e.clientX
      } else {
        targetRotX = ny * 0.12
        targetRotY = -Math.PI * 0.16 + nx * 0.28
      }
    }
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest('button, a, input, aside')) return
      isDragging = true
      prevX = e.clientX
    }
    const onPointerUp = () => {
      isDragging = false
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth
      const h = container.clientHeight || window.innerHeight
      applyCameraFraming(w, h)
      renderer.setSize(w, h)
    })
    ro.observe(container)

    let raf = 0
    const clock = new THREE.Clock()
    let paused = false
    const onVis = () => {
      paused = document.hidden
    }
    document.addEventListener('visibilitychange', onVis)

    const animate = () => {
      raf = window.requestAnimationFrame(animate)
      if (paused) return
      const t = clock.getElapsedTime()

      root.rotation.x += (targetRotX - root.rotation.x) * 0.045
      root.rotation.y += (targetRotY - root.rotation.y) * 0.045
      root.position.y = Math.sin(t * 0.85) * 0.08

      crystal.position.y = 1.7 + Math.sin(t * 1.55) * 0.15
      crystal.rotation.y = t * 0.55

      ring1.rotation.z = t * 0.12
      ring2.rotation.z = -t * 0.09
      motes.rotation.y = t * 0.03

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
      ro.disconnect()

      envMap.dispose()
      shadowTex.dispose()
      shadowPlaneGeo.dispose()
      shadowPlaneMat.dispose()
      frameGeo.dispose()
      trimGeo.dispose()
      sqGeo.dispose()
      crystalGeo.dispose()
      crystalEdgesGeo.dispose()
      crystalEdgesMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      ring2Geo.dispose()
      ring2Mat.dispose()
      moteGeo.dispose()
      moteMat.dispose()
      disposeThemeMaterials(mats)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [theme, tier])

  if (tier === 'css') {
    return (
      <div className={`hero-backdrop-css3d ${dimmed ? 'dimmed' : ''}`} aria-hidden="true">
        <div className="css3d-board-slab" onClick={onSelectChess}>
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              className={`css3d-sq ${(Math.floor(idx / 4) + (idx % 4)) % 2 === 1 ? 'dark' : ''}`}
            />
          ))}
          <div
            className="css3d-crystal"
            onClick={e => {
              e.stopPropagation()
              onSelectTrivia?.()
            }}
          >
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
      className={`hero-fullscreen-webgl ${dimmed ? 'dimmed' : ''}`}
      aria-hidden="true"
    />
  )
}
