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
import {
  createBoardRimTexture,
  createSoftShadowTexture,
  createStudioEnvironment,
} from './studioEnv'
import type { RenderTier } from './deviceTier'
import type { BoardThemeId } from '../lib/api'
import { resolveBoardTheme } from '../lib/boardThemes'

export type CameraPreset = 'iso' | 'cinematic' | 'top'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1']

const PRESET_PARAMS: Record<CameraPreset, { pitch: number; radius: number }> = {
  iso: { pitch: 0.9, radius: 15.6 },
  cinematic: { pitch: 0.58, radius: 14.2 },
  top: { pitch: 1.38, radius: 15.4 },
}

function squareToWorld(sq: string): [number, number] {
  const f = FILES.indexOf(sq[0])
  const r = RANKS.indexOf(sq[1])
  return [f - 3.5, r - 3.5]
}

const COLLAR_RADIUS: Record<PieceType, number> = {
  p: 0.365,
  b: 0.385,
  r: 0.395,
  n: 0.395,
  q: 0.415,
  k: 0.435,
}

/**
 * Full-Viewport Playable 3D Marble/Wood Chessboard with custom per-user board themes,
 * high-contrast pedestal collars, premove highlights, smooth tap-vs-orbit gesture isolation,
 * and unmistakable raised 3D legal move beacons.
 */
export function PlayableChess3D({
  fen,
  theme,
  boardTheme = 'auto',
  tier,
  flipped,
  cameraPreset,
  selectedSq,
  legalTargets,
  isPremoveMode = false,
  premove,
  premoves,
  lastMove,
  inCheckSq,
  onSquareClick,
}: {
  fen: string
  theme: VisualTheme
  boardTheme?: BoardThemeId
  tier: RenderTier
  flipped: boolean
  cameraPreset: CameraPreset
  selectedSq: Square | null
  legalTargets: Map<Square, boolean>
  isPremoveMode?: boolean
  premove?: { from: Square; to: Square } | null
  premoves?: Array<{ from: Square; to: Square }>
  lastMove: { from: string; to: string } | null
  inCheckSq: Square | null
  onSquareClick: (sq: Square) => void
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const clickCbRef = useRef(onSquareClick)
  clickCbRef.current = onSquareClick

  const sceneStateRef = useRef<{
    pieceGroup: THREE.Group
    overlayGroup: THREE.Group
    mats: ReturnType<typeof createThemeMaterials>
    geoms: ReturnType<typeof getPieceGeometries>
    collarGeo: THREE.CylinderGeometry
    lite: boolean
    flipped: boolean
    targetAngle: number
    targetPitch: number
    targetRadius: number
    selectedSq: Square | null
    hoveredSq: Square | null
    pieceMap: Map<string, THREE.Mesh>
    anims: Array<{ mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }>
  } | null>(null)

  useEffect(() => {
    const container = hostRef.current
    if (!container) return

    const lite = tier === 'lite'
    const scene = new THREE.Scene()
    const w = container.clientWidth || window.innerWidth
    const h = container.clientHeight || window.innerHeight

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 100)
    const renderer = new THREE.WebGLRenderer({
      antialias: !lite,
      alpha: true,
      powerPreference: lite ? 'low-power' : 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2))
    renderer.setSize(w, h)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = theme === 'dark' ? 1.26 : 1.08
    if (!lite) {
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
    }
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    // HDR Studio Softbox Reflections
    const envMap = createStudioEnvironment(renderer, theme)
    scene.environment = envMap

    scene.add(
      new THREE.HemisphereLight(
        theme === 'dark' ? 0xe6f7ef : 0xf8fafc,
        theme === 'dark' ? 0x0f1a14 : 0xcbd5e1,
        theme === 'dark' ? 0.68 : 0.98,
      ),
    )

    const key = new THREE.DirectionalLight(
      theme === 'dark' ? 0xffefd0 : 0xffffff,
      theme === 'dark' ? 2.25 : 1.95,
    )
    key.position.set(6, 13, 7)
    if (!lite) {
      key.castShadow = true
      key.shadow.mapSize.set(1024, 1024)
      key.shadow.camera.near = 2
      key.shadow.camera.far = 32
      key.shadow.camera.left = -6.2
      key.shadow.camera.right = 6.2
      key.shadow.camera.top = 6.2
      key.shadow.camera.bottom = -6.2
      key.shadow.bias = -0.0005
    }
    scene.add(key)

    // Warm front fill light so dark pieces always catch clean sculpted highlights from player angle
    const frontFill = new THREE.DirectionalLight(
      theme === 'dark' ? 0xdbeafe : 0xffffff,
      theme === 'dark' ? 0.95 : 0.65,
    )
    frontFill.position.set(-4, 7, 10)
    scene.add(frontFill)

    const rim = new THREE.DirectionalLight(
      theme === 'dark' ? 0x34f0a3 : 0x94a3b8,
      theme === 'dark' ? 0.92 : 0.55,
    )
    rim.position.set(-8, 6, -7)
    scene.add(rim)

    const spec = resolveBoardTheme(boardTheme, theme)
    const mats = createThemeMaterials(theme, lite, boardTheme)
    const geoms = getPieceGeometries(lite)
    const collarGeo = new THREE.CylinderGeometry(1, 1.05, 0.055, lite ? 16 : 28)
    const rimTex = createBoardRimTexture(theme, {
      frameHex: spec.frameHex,
      borderLineColor: spec.borderLineColor,
      coordColor: spec.coordColor,
    })
    const shadowTex = createSoftShadowTexture(theme)

    // Grounded soft shadow plane beneath board
    const shadowGeo = new THREE.PlaneGeometry(13.5, 13.5)
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: theme === 'dark' ? 0.88 : 0.65,
    })
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
    shadowMesh.rotation.x = -Math.PI / 2
    shadowMesh.position.y = -0.58
    scene.add(shadowMesh)

    // Sculpted board plinth with engraved coordinates on top face
    const rimTopMat = new THREE.MeshStandardMaterial({
      map: rimTex,
      metalness: theme === 'dark' ? 0.35 : 0.04,
      roughness: theme === 'dark' ? 0.28 : 0.52,
      envMapIntensity: 1.0,
    })
    const frameGeo = new THREE.BoxGeometry(9.2, 0.48, 9.2)
    const frameMats = [
      mats.boardFrame,
      mats.boardFrame,
      rimTopMat,
      mats.boardFrame,
      mats.boardFrame,
      mats.boardFrame,
    ]
    const frame = new THREE.Mesh(frameGeo, frameMats)
    frame.position.y = -0.24
    if (!lite) {
      frame.receiveShadow = true
      frame.castShadow = true
    }
    scene.add(frame)

    // Metallic brass trim collar framing the 8x8 stone grid
    const trimGeo = new THREE.BoxGeometry(8.14, 0.045, 8.14)
    const trim = new THREE.Mesh(trimGeo, mats.boardTrim)
    trim.position.y = 0.005
    scene.add(trim)

    // 64 veined marble squares
    const sqGeo = new THREE.BoxGeometry(0.985, 0.075, 0.985)
    const squareMeshes: THREE.Mesh[] = []
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sqName = `${FILES[c]}${RANKS[r]}`
        const isDark = (r + c) % 2 === 1
        const sqMesh = new THREE.Mesh(sqGeo, isDark ? mats.darkSquare : mats.lightSquare)
        sqMesh.position.set(c - 3.5, 0.015, r - 3.5)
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

    const preset = PRESET_PARAMS[cameraPreset]
    sceneStateRef.current = {
      pieceGroup,
      overlayGroup,
      mats,
      geoms,
      collarGeo,
      lite,
      flipped,
      targetAngle: flipped ? Math.PI : 0,
      targetPitch: preset.pitch,
      targetRadius: preset.radius,
      selectedSq,
      hoveredSq: null,
      pieceMap: new Map(),
      anims: [],
    }

    let orbitAngle = flipped ? Math.PI : 0
    let orbitPitch = preset.pitch
    let orbitRadius = preset.radius
    // Gesture model: a press is a TAP until the pointer travels past a slop threshold
    // (larger for touch). Only then does it become an orbit drag, so taps never rotate
    // the board and orbit drags never trigger moves.
    let pressed = false
    let orbiting = false
    let activePointerId: number | null = null
    let startPos = { x: 0, y: 0 }
    let lastPos = { x: 0, y: 0 }
    let slop = 8

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()

    const pickSquare = (e: PointerEvent): Square | null => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects([...pieceGroup.children, ...squareMeshes], false)
      return (hits[0]?.object?.userData?.square as Square | undefined) ?? null
    }

    const onPointerDown = (e: PointerEvent) => {
      if (activePointerId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return
      activePointerId = e.pointerId
      pressed = true
      orbiting = false
      slop = e.pointerType === 'mouse' ? 6 : 12
      startPos = { x: e.clientX, y: e.clientY }
      lastPos = { ...startPos }
      try {
        renderer.domElement.setPointerCapture(e.pointerId)
      } catch {}
    }

    const onPointerMove = (e: PointerEvent) => {
      const st = sceneStateRef.current
      if (!st) return
      if (pressed && e.pointerId === activePointerId) {
        if (!orbiting) {
          if (Math.hypot(e.clientX - startPos.x, e.clientY - startPos.y) < slop) return
          orbiting = true
          lastPos = { x: e.clientX, y: e.clientY }
          renderer.domElement.style.cursor = 'grabbing'
          return
        }
        const dx = e.clientX - lastPos.x
        const dy = e.clientY - lastPos.y
        st.targetAngle -= dx * 0.0065
        st.targetPitch = Math.max(0.42, Math.min(1.44, st.targetPitch + dy * 0.0045))
        lastPos = { x: e.clientX, y: e.clientY }
      } else if (!pressed && e.pointerType === 'mouse') {
        const hovered = pickSquare(e)
        st.hoveredSq = hovered
        renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab'
      }
    }

    const endPress = (e: PointerEvent, cancelled: boolean) => {
      if (e.pointerId !== activePointerId) return
      const wasTap = pressed && !orbiting && !cancelled
      pressed = false
      orbiting = false
      activePointerId = null
      try {
        renderer.domElement.releasePointerCapture(e.pointerId)
      } catch {}
      if (!wasTap) return
      const hitSq = pickSquare(e)
      if (hitSq) clickCbRef.current(hitSq)
    }
    const onPointerUp = (e: PointerEvent) => endPress(e, false)
    const onPointerCancel = (e: PointerEvent) => endPress(e, true)

    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    renderer.domElement.addEventListener('pointercancel', onPointerCancel)

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth || window.innerWidth
      const nh = container.clientHeight || window.innerHeight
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

      let diff = st.targetAngle - orbitAngle
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      orbitAngle += diff * 0.1
      orbitPitch += (st.targetPitch - orbitPitch) * 0.1
      orbitRadius += (st.targetRadius - orbitRadius) * 0.1

      const cw = renderer.domElement.clientWidth || 1
      const ch = renderer.domElement.clientHeight || 1
      const aspect = cw / ch
      // Pull camera back on portrait phones so files a–h and rim coordinates breathe cleanly inside screen edges
      const portraitBoost = aspect < 0.95 ? Math.min(2.05, 1.04 / Math.max(aspect, 0.42)) : 1
      const effectiveRadius = orbitRadius * portraitBoost

      const wideOffset = cw > 1060 ? 0.65 : 0
      camera.position.set(
        Math.sin(orbitAngle) * Math.cos(orbitPitch) * effectiveRadius + wideOffset,
        Math.sin(orbitPitch) * effectiveRadius,
        Math.cos(orbitAngle) * Math.cos(orbitPitch) * effectiveRadius,
      )
      camera.lookAt(wideOffset, 0.12, 0)

      // Smooth arc-lift move animations
      const animatedMeshes = new Set<THREE.Mesh>()
      for (let i = st.anims.length - 1; i >= 0; i--) {
        const a = st.anims[i]
        animatedMeshes.add(a.mesh)
        a.t = Math.min(1, a.t + dt * 5.2)
        const ease = 1 - Math.pow(1 - a.t, 3)
        a.mesh.position.lerpVectors(a.from, a.to, ease)
        a.mesh.position.y += Math.sin(ease * Math.PI) * 0.72
        if (a.t >= 1) st.anims.splice(i, 1)
      }

      // Smooth hover & selection piece levitation
      const t = clock.elapsedTime
      st.pieceMap.forEach((mesh, sq) => {
        if (animatedMeshes.has(mesh)) return
        const targetY =
          st.selectedSq === sq
            ? 0.42 + Math.sin(t * 4.5) * 0.04
            : st.hoveredSq === sq
              ? 0.14
              : 0.055
        mesh.position.y += (targetY - mesh.position.y) * 0.18
      })

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel)
      ro.disconnect()

      overlayGroup.traverse(obj => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
          else obj.material.dispose()
        }
      })
      envMap.dispose()
      rimTex.dispose()
      rimTopMat.dispose()
      shadowTex.dispose()
      shadowGeo.dispose()
      shadowMat.dispose()
      frameGeo.dispose()
      trimGeo.dispose()
      sqGeo.dispose()
      collarGeo.dispose()
      disposeThemeMaterials(mats)
      renderer.dispose()
      sceneStateRef.current = null
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [theme, boardTheme, tier])

  // Respond to board flip & camera preset changes smoothly
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return
    st.flipped = flipped
    st.targetAngle = flipped ? Math.PI : 0
    const p = PRESET_PARAMS[cameraPreset]
    st.targetPitch = p.pitch
    st.targetRadius = p.radius
  }, [flipped, cameraPreset])

  // Sync selected square for levitation
  useEffect(() => {
    if (sceneStateRef.current) sceneStateRef.current.selectedSq = selectedSq
  }, [selectedSq])

  // Sync 3D pieces with FEN
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return

    const chess = new Chess(fen)
    const board = chess.board()

    let movedFromVec: THREE.Vector3 | null = null
    if (lastMove?.from) {
      const [fx, fz] = squareToWorld(lastMove.from)
      movedFromVec = new THREE.Vector3(fx, 0.055, fz)
    }

    // Detect castling so both King and Rook animate smoothly across the 3D marble board
    let castledRook: { from: THREE.Vector3; toSq: string } | null = null
    if (lastMove) {
      if (lastMove.from === 'e1' && lastMove.to === 'g1') {
        const [rx, rz] = squareToWorld('h1')
        castledRook = { from: new THREE.Vector3(rx, 0.055, rz), toSq: 'f1' }
      } else if (lastMove.from === 'e1' && lastMove.to === 'c1') {
        const [rx, rz] = squareToWorld('a1')
        castledRook = { from: new THREE.Vector3(rx, 0.055, rz), toSq: 'd1' }
      } else if (lastMove.from === 'e8' && lastMove.to === 'g8') {
        const [rx, rz] = squareToWorld('h8')
        castledRook = { from: new THREE.Vector3(rx, 0.055, rz), toSq: 'f8' }
      } else if (lastMove.from === 'e8' && lastMove.to === 'c8') {
        const [rx, rz] = squareToWorld('a8')
        castledRook = { from: new THREE.Vector3(rx, 0.055, rz), toSq: 'd8' }
      }
    }

    st.pieceGroup.clear()
    st.pieceMap.clear()
    st.anims = []

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c]
        if (!cell) continue
        const sq = `${FILES[c]}${RANKS[r]}`
        const pieceType = cell.type as PieceType
        const mesh = new THREE.Mesh(
          st.geoms[pieceType],
          cell.color === 'w' ? st.mats.whitePiece : st.mats.blackPiece,
        )
        mesh.scale.setScalar(0.84)
        const targetPos = new THREE.Vector3(c - 3.5, 0.055, r - 3.5)
        mesh.position.copy(targetPos)
        if (pieceType === 'n') {
          mesh.rotation.y = cell.color === 'w' ? Math.PI / 2 : -Math.PI / 2
        }
        mesh.userData.square = sq
        if (!st.lite) {
          mesh.castShadow = true
          mesh.receiveShadow = true
        }

        // Contrasting base pedestal collar so pieces never blend into matching squares
        const collarR = COLLAR_RADIUS[pieceType]
        const collar = new THREE.Mesh(
          st.collarGeo,
          cell.color === 'w' ? st.mats.whiteCollar : st.mats.blackCollar,
        )
        collar.scale.set(collarR, 1, collarR)
        collar.position.y = 0.022
        collar.userData.square = sq
        mesh.add(collar)

        st.pieceGroup.add(mesh)
        st.pieceMap.set(sq, mesh)

        if (lastMove && lastMove.to === sq && movedFromVec) {
          mesh.position.copy(movedFromVec)
          st.anims.push({ mesh, from: movedFromVec.clone(), to: targetPos.clone(), t: 0 })
        } else if (castledRook && castledRook.toSq === sq && pieceType === 'r') {
          mesh.position.copy(castledRook.from)
          st.anims.push({ mesh, from: castledRook.from.clone(), to: targetPos.clone(), t: 0 })
        }
      }
    }
  }, [fen, lastMove?.from, lastMove?.to, theme, boardTheme, tier])

  // Sync square highlights, premove markers, & high-visibility raised 3D legal move markers
  useEffect(() => {
    const st = sceneStateRef.current
    if (!st) return

    st.overlayGroup.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose())
        else obj.material.dispose()
      }
    })
    st.overlayGroup.clear()

    const addPlate = (sq: string, color: number, opacity: number, y = 0.056) => {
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
      addPlate(lastMove.from, 0xe0b052, 0.34, 0.055)
      addPlate(lastMove.to, 0xe0b052, 0.44, 0.055)
    }

    const allPremoves = premoves && premoves.length > 0 ? premoves : premove ? [premove] : []
    for (const pm of allPremoves) {
      addPlate(pm.from, 0xe11d48, 0.42, 0.057)
      addPlate(pm.to, 0xf43f5e, 0.54, 0.057)
    }

    if (selectedSq) {
      addPlate(selectedSq, isPremoveMode ? 0xf43f5e : 0x10b981, 0.4, 0.058)
      // Subtle ring beneath the levitating selected piece
      const [sx, sz] = squareToWorld(selectedSq)
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.42, 28),
        new THREE.MeshBasicMaterial({
          color: isPremoveMode ? 0xfb7185 : 0x34f0a3,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      )
      halo.rotation.x = -Math.PI / 2
      halo.position.set(sx, 0.064, sz)
      st.overlayGroup.add(halo)
    }

    if (inCheckSq) {
      addPlate(inCheckSq, 0xe34b42, 0.7, 0.06)
    }

    const quietFillColor = isPremoveMode ? 0xffe4e6 : 0xffffff
    const quietOutlineColor = isPremoveMode ? 0x881337 : 0x0a0d12
    const captureFillColor = isPremoveMode ? 0xfda4af : 0xffffff
    const captureOutlineColor = isPremoveMode ? 0x881337 : 0x0a0d12

    legalTargets.forEach((isCapture, sq) => {
      const [x, z] = squareToWorld(sq)
      if (isCapture) {
        // Sleek hollow white capture ring with thin dark outline (no heavy square wash)
        const backing = new THREE.Mesh(
          new THREE.RingGeometry(0.348, 0.442, 28),
          new THREE.MeshBasicMaterial({
            color: captureOutlineColor,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
          }),
        )
        backing.rotation.x = -Math.PI / 2
        backing.position.set(x, 0.066, z)
        st.overlayGroup.add(backing)

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.365, 0.425, 28),
          new THREE.MeshBasicMaterial({
            color: captureFillColor,
            transparent: true,
            opacity: 0.98,
            depthWrite: false,
          }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.set(x, 0.07, z)
        st.overlayGroup.add(ring)
      } else {
        // Small, crisp flat white circle with sharp black outline (no oversized puck, no wash)
        const outline = new THREE.Mesh(
          new THREE.RingGeometry(0.112, 0.152, 24),
          new THREE.MeshBasicMaterial({
            color: quietOutlineColor,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
          }),
        )
        outline.rotation.x = -Math.PI / 2
        outline.position.set(x, 0.066, z)
        st.overlayGroup.add(outline)

        const dot = new THREE.Mesh(
          new THREE.CircleGeometry(0.115, 24),
          new THREE.MeshBasicMaterial({
            color: quietFillColor,
            transparent: true,
            opacity: 0.98,
            depthWrite: false,
          }),
        )
        dot.rotation.x = -Math.PI / 2
        dot.position.set(x, 0.068, z)
        st.overlayGroup.add(dot)
      }
    })
  }, [
    selectedSq,
    legalTargets,
    isPremoveMode,
    premove?.from,
    premove?.to,
    premoves,
    lastMove?.from,
    lastMove?.to,
    inCheckSq,
    theme,
    boardTheme,
    tier,
  ])

  return (
    <div className="chess-fullscreen-3d">
      <div ref={hostRef} className="chess-3d-canvas" aria-label="Full-viewport Interactive 3D Chessboard" />
    </div>
  )
}
