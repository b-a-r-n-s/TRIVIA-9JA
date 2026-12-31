import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { Chess, type Square } from 'chess.js'
import {
  createThemeMaterials,
  disposeThemeMaterials,
  getPieceGeometries,
  type PieceType,
  type VisualTheme,
} from './chessGeometry'
import type { RenderTier } from './deviceTier'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

function squareToWorld(sq: string): [number, number] {
  const f = FILES.indexOf(sq[0])
  const r = RANKS.indexOf(sq[1])
  return [f - 3.5, r - 3.5]
}

/**
 * True playable 3D Isometric Chessboard powered by procedural Three.js + raycasting.
 * Supports click/tap piece selection, glowing 3D legal move indicators, last-move highlights,
 * crimson check halo, smooth arc-lift piece motion, board flip, and gentle drag orbit.
 */
export function PlayableChess3D({
  fen,
  theme,
  tier,
  flipped,
  selectedSq,
  legalTargets,
  lastMove,
  inCheckSq,
  onSquareClick,
}: {
  fen: string
  theme: VisualTheme
  tier: RenderTier
  flipped: boolean
  selectedSq: Square | null
  legalTargets: Map<Square, boolean>
  lastMove: { from: string; to: string } | null
  inCheckSq: Square | null
  onSquareClick: (sq: Square) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const clickCbRef = useRef(onSquareClick)
  clickCbRef.current = onSquareClick

  // Mutable scene handles so FEN/selection updates don't tear down the WebGL context!
  const sceneStateRef = useRef<{
    pieceGroup: THREE.Group
    overlayGroup: THREE.Group
    mats: ReturnType<typeof createThemeMaterials>
    geoms: ReturnType<typeof getPieceGeometries>
    lite: boolean
    flipped: boolean
    targetAngle: number
    pieceMap: Map<string, THREE.Mesh>
    anims: Array<{ mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }>
  } | null>(null)

  // Initialize WebGL board once per theme / tier
  useEffect(() => {
    const container = hostRef.current
    if (!container) return

    const lite = tier === 'lite'
    const scene = new THREE.Scene()
    const w = container.clientWidth || 560
    const h = container.clientHeight || 560

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100)
    const renderer = new THREE.WebGLRenderer({
      antialias: !lite,
      alpha: true,
      powerPreference: lite ? 'low-power' : 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.15 : 2))
    renderer.setSize(w, h)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = theme === 'dark' ? 1.18 : 1.06
    if (!lite) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
    }
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // Lighting
    scene.add(new THREE.AmbientLight(theme === 'dark' ? 0xe0f2ea : 0xfffaf0, theme === 'dark' ? 0.72 : 1.3))

    const key = new THREE.DirectionalLight(theme === 'dark' ? 0xffebb8 : 0xfffaf0, theme === 'dark' ? 2.0 : 1.8)
    key.position.set(5, 13, 6)
    if (!lite) {
      key.castShadow = true
      key.shadow.mapSize.set(1024, 1024)
      key.shadow.camera.near = 2
      key.shadow.camera.far = 30
      key.shadow.camera.left = -6
      key.shadow.camera.right = 6
      key.shadow.camera.top = 6
      key.shadow.camera.bottom = -6
      key.shadow.bias = -0.0005
    }
    scene.add(key)

    const fill = new THREE.DirectionalLight(theme === 'dark' ? 0x22d18c : 0xa3d4bc, theme === 'dark' ? 0.7 : 0.45)
    fill.position.set(-7, 6, -6)
    scene.add(fill)

    const mats = createThemeMaterials(theme, lite)
    const geoms = getPieceGeometries(lite)

    // Board plinth & trim
    const frameGeo = new THREE.BoxGeometry(8.72, 0.44, 8.72)
    const frame = new THREE.Mesh(frameGeo, mats.boardFrame)
    frame.position.y = -0.25
    if (!lite) {
      frame.receiveShadow = true
      frame.castShadow = true
    }
    scene.add(frame)

    const trimGeo = new THREE.BoxGeometry(8.18, 0.05, 8.18)
    const trim = new THREE.Mesh(trimGeo, mats.boardTrim)
    trim.position.y = -0.01
    scene.add(trim)

    // 64 raycastable squares
    const sqGeo = new THREE.BoxGeometry(0.985, 0.08, 0.985)
    const squareMeshes: THREE.Mesh[] = []
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sqName = `${FILES[c]}${RANKS[r]}`
        const isDark = (r + c) % 2 === 1
        const sqMesh = new THREE.Mesh(sqGeo, isDark ? mats.darkSquare : mats.lightSquare)
        sqMesh.position.set(c - 3.5, 0.0, r - 3.5)
        sqMesh.userData.square = sqName
        if (!lite) sqMesh.receiveShadow = true
        scene.add(sqMesh)
        squareMeshes.push(sqMesh)
      }
    }

    const overlayGroup = new THREE.Group()
    scene.add(overlayGroup)

    const pieceGroup = new THREE.Group()
    scene.add(pieceGroup)

    sceneStateRef.current = {
      pieceGroup,
      overlayGroup,
      mats,
      geoms,
      lite,
      flipped,
      targetAngle: flipped ? Math.PI : 0,
      pieceMap: new Map(),
      anims: [],
    }

    // Camera orbit + click raycasting
    let orbitAngle = flipped ? Math.PI : 0
    let orbitPitch = 0.92 // ~52° elevated isometric view — great readability!
    let dragging = false
    let downPos = { x: 0, y: 0 }
    let movedDist = 0

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    const onPointerDown = (e: PointerEvent) => {
      dragging = true
      downPos = { x: e.clientX, y: e.clientY }
      movedDist = 0
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || !sceneStateRef.current) return
      const dx = e.clientX - downPos.x
      const dy = e.clientY - downPos.y
      movedDist += Math.hypot(dx, dy)
      sceneStateRef.current.targetAngle -= dx * 0.0065
      orbitPitch = Math.max(0.55, Math.min(1.42, orbitPitch + dy * 0.0045))
      downPos = { x: e.clientX, y: e.clientY }
    }

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = dragging && movedDist < 7
      dragging = false
      if (!wasClick) return

      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)

      // Check both pieces and squares so clicking the top of a tall King selects its square!
      const targets = [...pieceGroup.children, ...squareMeshes]
      const hits = raycaster.intersectObjects(targets, false)
      const hitSq = hits[0]?.object?.userData?.square as Square | undefined
      if (hitSq) clickCbRef.current(hitSq)
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth || 560
      const nh = container.clientHeight || 560
      camera.aspect = nw / nh
      camera.updateProjectionMatrix()
      renderer.setSize(nw, nh)
    })
    ro.observe(container)

    let raf = 0
    const clock = new THREE.Clock()

    const animate = () => {
      raf = window.requestAnimationFrame(animate)
      const dt = Math.min(clock.getDelta(), 0.05)
      const st = sceneStateRef.current
      if (!st) return

      // Smoothly interpolate camera orbit angle
      let diff = st.targetAngle - orbitAngle
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      orbitAngle += diff * 0.1

      const radius = 15.6
      camera.position.set(
        Math.sin(orbitAngle) * Math.cos(orbitPitch) * radius,
        Math.sin(orbitPitch) * radius,
        Math.cos(orbitAngle) * Math.cos(orbitPitch) * radius,
      )
      camera.lookAt(0, 0.1, 0)

      // Animate piece arc-lift movements
      for (let i = st.anims.length - 1; i >= 0; i--) {
        const a = st.anims[i]
        a.t = Math.min(1, a.t + dt * 5.2)
        const ease = 1 - Math.pow(1 - a.t, 3)
        a.mesh.position.lerpVectors(a.from, a.to, ease)
        a.mesh.position.y += Math.sin(ease * Math.PI) * 0.65
        if (a.t >= 1) st.anims.splice(i, 1)
      }

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      ro.disconnect()
      frameGeo.dispose()
      trimGeo.dispose()
      sqGeo.dispose()
      disposeThemeMaterials(mats)
      renderer.dispose()
      sceneStateRef.current = null
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [theme, tier])

  // Flip camera smoothly when flipped prop changes
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return
    st.flipped = flipped
    st.targetAngle = flipped ? Math.PI : 0
  }, [flipped])

  // Synchronize 3D pieces with FEN
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return

    const chess = new Chess(fen)
    const board = chess.board()

    // Track previous position of last moved piece for smooth arc animation
    let movedFromVec: THREE.Vector3 | null = null
    if (lastMove?.from) {
      const [fx, fz] = squareToWorld(lastMove.from)
      movedFromVec = new THREE.Vector3(fx, 0.05, fz)
    }

    st.pieceGroup.clear()
    st.pieceMap.clear()
    st.anims = []

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c]
        if (!cell) continue
        const sq = `${FILES[c]}${RANKS[r]}`
        const mesh = new THREE.Mesh(
          st.geoms[cell.type as PieceType],
          cell.color === 'w' ? st.mats.whitePiece : st.mats.blackPiece,
        )
        mesh.scale.setScalar(0.84)
        const targetPos = new THREE.Vector3(c - 3.5, 0.05, r - 3.5)
        mesh.position.copy(targetPos)
        if (cell.type === 'n') {
          mesh.rotation.y = cell.color === 'w' ? Math.PI / 2 : -Math.PI / 2
        }
        mesh.userData.square = sq
        if (!st.lite) {
          mesh.castShadow = true
          mesh.receiveShadow = true
        }
        st.pieceGroup.add(mesh)
        st.pieceMap.set(sq, mesh)

        if (lastMove && lastMove.to === sq && movedFromVec) {
          mesh.position.copy(movedFromVec)
          st.anims.push({ mesh, from: movedFromVec.clone(), to: targetPos.clone(), t: 0 })
        }
      }
    }
  }, [fen, lastMove?.from, lastMove?.to, theme, tier])

  // Synchronize 3D square highlights (selected, last move, legal dots/rings, check halo)
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return

    // Dispose old overlay geometries/materials
    st.overlayGroup.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
        else obj.material.dispose()
      }
    })
    st.overlayGroup.clear()

    const addSquarePlate = (sq: string, color: number, opacity: number, y = 0.048) => {
      const [x, z] = squareToWorld(sq)
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      )
      m.rotation.x = -Math.PI / 2
      m.position.set(x, y, z)
      st.overlayGroup.add(m)
    }

    if (lastMove) {
      addSquarePlate(lastMove.from, 0xd9a94e, 0.34, 0.046)
      addSquarePlate(lastMove.to, 0xd9a94e, 0.44, 0.046)
    }

    if (selectedSq) {
      addSquarePlate(selectedSq, 0x22c882, 0.5, 0.049)
    }

    if (inCheckSq) {
      addSquarePlate(inCheckSq, 0xe34b42, 0.65, 0.05)
    }

    legalTargets.forEach((isCapture, sq) => {
      const [x, z] = squareToWorld(sq)
      const geo = isCapture
        ? new THREE.RingGeometry(0.32, 0.44, 24)
        : new THREE.CircleGeometry(0.17, 20)
      const mat = new THREE.MeshBasicMaterial({
        color: isCapture ? 0xe0a944 : 0x22c882,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
      const marker = new THREE.Mesh(geo, mat)
      marker.rotation.x = -Math.PI / 2
      marker.position.set(x, 0.054, z)
      st.overlayGroup.add(marker)
    })
  }, [selectedSq, legalTargets, lastMove?.from, lastMove?.to, inCheckSq, theme, tier])

  return (
    <div className="chess-3d-viewport">
      <div ref={hostRef} className="chess-3d-canvas" aria-label="Interactive 3D Chessboard" />
      <span className="chess-3d-hint">Drag to orbit · Click piece to move</span>
    </div>
  )
}
