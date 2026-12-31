import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { createMarbleTexture } from './studioEnv'

export type PieceType = 'p' | 'r' | 'n' | 'b' | 'q' | 'k'
export type VisualTheme = 'dark' | 'light'

type PieceGeometrySet = Record<PieceType, THREE.BufferGeometry>

let cachedGeomsHigh: PieceGeometrySet | null = null
let cachedGeomsLite: PieceGeometrySet | null = null

function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone()
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  return g
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(normalizeGeo)
  const merged = mergeGeometries(normalized, false)
  parts.forEach(p => p.dispose())
  normalized.forEach(n => n.dispose())
  if (!merged) throw new Error('Could not merge chess piece geometry')
  merged.computeVertexNormals()
  return merged
}

function lathe(points: Array<[number, number]>, segments: number): THREE.LatheGeometry {
  return new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  )
}

function buildPawn(seg: number): THREE.BufferGeometry {
  const body = lathe(
    [
      [0.001, 0.0],
      [0.33, 0.0],
      [0.34, 0.07],
      [0.29, 0.13],
      [0.25, 0.18],
      [0.16, 0.42],
      [0.115, 0.58],
      [0.19, 0.63],
      [0.12, 0.69],
      [0.001, 0.72],
    ],
    seg,
  )
  const head = new THREE.SphereGeometry(0.185, seg, Math.max(10, seg / 2))
  head.translate(0, 0.85, 0)
  return mergeParts([body, head])
}

function buildRook(seg: number): THREE.BufferGeometry {
  const tower = lathe(
    [
      [0.001, 0.0],
      [0.36, 0.0],
      [0.37, 0.08],
      [0.31, 0.15],
      [0.25, 0.24],
      [0.21, 0.74],
      [0.29, 0.84],
      [0.29, 0.96],
      [0.001, 0.96],
    ],
    seg,
  )
  const parts: THREE.BufferGeometry[] = [tower]
  // 6 carved architectural battlements around turret perimeter
  const crenelCount = 6
  for (let i = 0; i < crenelCount; i++) {
    const a = (i / crenelCount) * Math.PI * 2
    const merlon = new THREE.BoxGeometry(0.12, 0.15, 0.11)
    merlon.rotateY(-a)
    merlon.translate(Math.cos(a) * 0.225, 1.03, Math.sin(a) * 0.225)
    parts.push(merlon)
  }
  return mergeParts(parts)
}

function buildKnight(seg: number): THREE.BufferGeometry {
  // Turned Staunton pedestal + sculpted angular architectural horsehead
  const pedestal = lathe(
    [
      [0.001, 0.0],
      [0.36, 0.0],
      [0.37, 0.08],
      [0.31, 0.16],
      [0.24, 0.24],
      [0.26, 0.29],
      [0.001, 0.29],
    ],
    seg,
  )

  const shape = new THREE.Shape()
  shape.moveTo(-0.2, 0.26)
  shape.lineTo(0.22, 0.26)
  shape.quadraticCurveTo(0.26, 0.56, 0.17, 0.88)
  shape.quadraticCurveTo(0.12, 1.08, -0.02, 1.18)
  shape.lineTo(-0.07, 1.28) // sculpted ear
  shape.lineTo(-0.12, 1.13)
  shape.quadraticCurveTo(-0.28, 1.04, -0.35, 0.86) // proud muzzle
  shape.lineTo(-0.27, 0.77) // jaw
  shape.quadraticCurveTo(-0.12, 0.76, -0.08, 0.65)
  shape.quadraticCurveTo(-0.19, 0.48, -0.2, 0.26)

  const depth = 0.24
  const head = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: seg > 16 ? 3 : 1,
    steps: 1,
    bevelSize: 0.048,
    bevelThickness: 0.048,
    curveSegments: seg > 16 ? 10 : 5,
  })
  head.translate(0, 0, -depth / 2)
  return mergeParts([pedestal, head])
}

function buildBishop(seg: number): THREE.BufferGeometry {
  const body = lathe(
    [
      [0.001, 0.0],
      [0.35, 0.0],
      [0.36, 0.08],
      [0.29, 0.16],
      [0.18, 0.46],
      [0.135, 0.72],
      [0.22, 0.79],
      [0.145, 0.85],
      [0.225, 1.04],
      [0.165, 1.22],
      [0.055, 1.32],
      [0.001, 1.34],
    ],
    seg,
  )
  const finial = new THREE.SphereGeometry(0.07, Math.max(10, seg / 2), Math.max(8, seg / 2))
  finial.translate(0, 1.39, 0)
  return mergeParts([body, finial])
}

function buildQueen(seg: number): THREE.BufferGeometry {
  const body = lathe(
    [
      [0.001, 0.0],
      [0.38, 0.0],
      [0.39, 0.09],
      [0.31, 0.18],
      [0.2, 0.56],
      [0.15, 0.88],
      [0.25, 0.96],
      [0.175, 1.03],
      [0.27, 1.32],
      [0.18, 1.36],
      [0.001, 1.36],
    ],
    seg,
  )
  const parts: THREE.BufferGeometry[] = [body]
  // 8-point royal coronet spikes + top pearl
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const spike = new THREE.ConeGeometry(0.052, 0.15, 6)
    spike.translate(Math.cos(a) * 0.21, 1.41, Math.sin(a) * 0.21)
    parts.push(spike)
  }
  const pearl = new THREE.SphereGeometry(0.082, Math.max(10, seg / 2), Math.max(8, seg / 2))
  pearl.translate(0, 1.48, 0)
  parts.push(pearl)
  return mergeParts(parts)
}

function buildKing(seg: number): THREE.BufferGeometry {
  const body = lathe(
    [
      [0.001, 0.0],
      [0.4, 0.0],
      [0.41, 0.1],
      [0.32, 0.2],
      [0.21, 0.62],
      [0.165, 0.96],
      [0.28, 1.05],
      [0.2, 1.13],
      [0.28, 1.42],
      [0.17, 1.49],
      [0.001, 1.5],
    ],
    seg,
  )
  // Crisp sculpted 3D royal cross finial
  const vBar = new THREE.BoxGeometry(0.085, 0.32, 0.085)
  vBar.translate(0, 1.66, 0)
  const hBar = new THREE.BoxGeometry(0.24, 0.082, 0.082)
  hBar.translate(0, 1.71, 0)
  return mergeParts([body, vBar, hBar])
}

export function getPieceGeometries(lite = false): PieceGeometrySet {
  if (lite && cachedGeomsLite) return cachedGeomsLite
  if (!lite && cachedGeomsHigh) return cachedGeomsHigh

  const seg = lite ? 14 : 28
  const set: PieceGeometrySet = {
    p: buildPawn(seg),
    r: buildRook(seg),
    n: buildKnight(seg),
    b: buildBishop(seg),
    q: buildQueen(seg),
    k: buildKing(seg),
  }

  if (lite) cachedGeomsLite = set
  else cachedGeomsHigh = set
  return set
}

export type ThemeMaterials = {
  whitePiece: THREE.MeshStandardMaterial
  blackPiece: THREE.MeshStandardMaterial
  lightSquare: THREE.MeshStandardMaterial
  darkSquare: THREE.MeshStandardMaterial
  boardFrame: THREE.MeshStandardMaterial
  boardTrim: THREE.MeshStandardMaterial
  crystal: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial
  textures: THREE.Texture[]
}

export function createThemeMaterials(theme: VisualTheme, lite = false): ThemeMaterials {
  if (theme === 'dark') {
    const lightMarble = createMarbleTexture('#d7d2c6', '#9a9384', 'rgba(255,255,255,0.08)', 3)
    const darkMarble = createMarbleTexture('#131b17', '#4e6c5c', 'rgba(19,184,116,0.06)', 7)

    return {
      whitePiece: new THREE.MeshStandardMaterial({
        color: 0xe7c275,
        metalness: 0.88,
        roughness: 0.19,
        envMapIntensity: 1.45,
      }),
      blackPiece: new THREE.MeshStandardMaterial({
        color: 0x181f1b,
        metalness: 0.62,
        roughness: 0.18,
        envMapIntensity: 1.65,
      }),
      lightSquare: new THREE.MeshStandardMaterial({
        map: lightMarble,
        metalness: 0.08,
        roughness: 0.28,
        envMapIntensity: 0.9,
      }),
      darkSquare: new THREE.MeshStandardMaterial({
        map: darkMarble,
        metalness: 0.24,
        roughness: 0.22,
        envMapIntensity: 1.1,
      }),
      boardFrame: new THREE.MeshStandardMaterial({
        color: 0x0b100d,
        metalness: 0.45,
        roughness: 0.26,
        envMapIntensity: 1.2,
      }),
      boardTrim: new THREE.MeshStandardMaterial({
        color: 0xd9aa4f,
        metalness: 0.92,
        roughness: 0.18,
        envMapIntensity: 1.5,
      }),
      crystal: lite
        ? new THREE.MeshStandardMaterial({
            color: 0x2de298,
            emissive: 0x0d6842,
            emissiveIntensity: 0.72,
            metalness: 0.25,
            roughness: 0.1,
            transparent: true,
            opacity: 0.9,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x45f2aa,
            emissive: 0x0c5e3c,
            emissiveIntensity: 0.48,
            metalness: 0.05,
            roughness: 0.06,
            transmission: 0.68,
            thickness: 1.6,
            ior: 1.58,
            clearcoat: 1,
            clearcoatRoughness: 0.04,
            envMapIntensity: 1.9,
          }),
      textures: [lightMarble, darkMarble],
    }
  }

  // Gallery White & Cool Graphite — pure Carrara marble & architectural slate-graphite
  const lightStone = createMarbleTexture('#f5f7fa', '#cbd5e1', 'rgba(255,255,255,0.4)', 11)
  const darkStone = createMarbleTexture('#334150', '#64748b', 'rgba(255,255,255,0.06)', 19)

  return {
    whitePiece: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.06,
      roughness: 0.24,
      envMapIntensity: 1.1,
    }),
    blackPiece: new THREE.MeshStandardMaterial({
      color: 0x1a222c,
      metalness: 0.32,
      roughness: 0.22,
      envMapIntensity: 1.35,
    }),
    lightSquare: new THREE.MeshStandardMaterial({
      map: lightStone,
      metalness: 0.03,
      roughness: 0.34,
      envMapIntensity: 0.9,
    }),
    darkSquare: new THREE.MeshStandardMaterial({
      map: darkStone,
      metalness: 0.14,
      roughness: 0.3,
      envMapIntensity: 1.05,
    }),
    boardFrame: new THREE.MeshStandardMaterial({
      color: 0xe6ebf1,
      metalness: 0.08,
      roughness: 0.36,
    }),
    boardTrim: new THREE.MeshStandardMaterial({
      color: 0xb8c4d1,
      metalness: 0.78,
      roughness: 0.22,
    }),
    crystal: lite
      ? new THREE.MeshStandardMaterial({
          color: 0x0ea66e,
          emissive: 0x064e3b,
          emissiveIntensity: 0.18,
          metalness: 0.2,
          roughness: 0.16,
          envMapIntensity: 1.3,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x10b981,
          emissive: 0x047857,
          emissiveIntensity: 0.16,
          metalness: 0.04,
          roughness: 0.08,
          transmission: 0.52,
          thickness: 1.4,
          ior: 1.52,
          clearcoat: 1,
          clearcoatRoughness: 0.05,
          envMapIntensity: 1.5,
        }),
    textures: [lightStone, darkStone],
  }
}

export function disposeThemeMaterials(mats: ThemeMaterials) {
  mats.whitePiece.dispose()
  mats.blackPiece.dispose()
  mats.lightSquare.dispose()
  mats.darkSquare.dispose()
  mats.boardFrame.dispose()
  mats.boardTrim.dispose()
  mats.crystal.dispose()
  mats.textures.forEach(t => t.dispose())
}
