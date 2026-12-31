import * as THREE from 'three'

export type PieceType = 'p' | 'r' | 'n' | 'b' | 'q' | 'k'
export type VisualTheme = 'dark' | 'light'

type PieceGeometrySet = Record<PieceType, THREE.BufferGeometry>

let cachedGeomsHigh: PieceGeometrySet | null = null
let cachedGeomsLite: PieceGeometrySet | null = null

function lathe(points: Array<[number, number]>, segments: number): THREE.LatheGeometry {
  const vecs = points.map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(vecs, segments)
  g.computeVertexNormals()
  return g
}

function buildKnightGeometry(segments: number): THREE.BufferGeometry {
  // Sculpted stylized Staunton knight profile via ExtrudeGeometry — crisp & ultra-lightweight
  const shape = new THREE.Shape()
  shape.moveTo(-0.32, 0.0)
  shape.lineTo(0.32, 0.0)
  shape.lineTo(0.28, 0.14)
  shape.lineTo(0.21, 0.22)
  shape.quadraticCurveTo(0.25, 0.45, 0.2, 0.72)
  shape.quadraticCurveTo(0.18, 0.94, 0.02, 1.06)
  shape.lineTo(-0.04, 1.14) // ear tip
  shape.lineTo(-0.1, 1.01)
  shape.quadraticCurveTo(-0.27, 0.92, -0.32, 0.76) // snout
  shape.lineTo(-0.25, 0.67) // chin
  shape.quadraticCurveTo(-0.11, 0.66, -0.07, 0.57)
  shape.quadraticCurveTo(-0.17, 0.42, -0.22, 0.22)
  shape.lineTo(-0.28, 0.14)
  shape.closePath()

  const depth = 0.24
  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: segments > 14 ? 3 : 1,
    steps: 1,
    bevelSize: 0.055,
    bevelThickness: 0.055,
    curveSegments: segments > 14 ? 10 : 5,
  })
  extrude.translate(0, 0, -depth / 2)
  extrude.computeVertexNormals()
  return extrude
}

export function getPieceGeometries(lite = false): PieceGeometrySet {
  if (lite && cachedGeomsLite) return cachedGeomsLite
  if (!lite && cachedGeomsHigh) return cachedGeomsHigh

  const seg = lite ? 12 : 24

  const set: PieceGeometrySet = {
    p: lathe(
      [
        [0.0, 0.0],
        [0.32, 0.0],
        [0.32, 0.09],
        [0.24, 0.16],
        [0.16, 0.34],
        [0.12, 0.52],
        [0.19, 0.57],
        [0.13, 0.62],
        [0.18, 0.73],
        [0.15, 0.84],
        [0.07, 0.89],
        [0.0, 0.9],
      ],
      seg,
    ),
    r: lathe(
      [
        [0.0, 0.0],
        [0.35, 0.0],
        [0.35, 0.1],
        [0.27, 0.18],
        [0.21, 0.36],
        [0.19, 0.76],
        [0.27, 0.84],
        [0.27, 1.04],
        [0.18, 1.04],
        [0.18, 0.96],
        [0.0, 0.96],
      ],
      seg,
    ),
    n: buildKnightGeometry(seg),
    b: lathe(
      [
        [0.0, 0.0],
        [0.34, 0.0],
        [0.34, 0.1],
        [0.25, 0.18],
        [0.16, 0.44],
        [0.13, 0.66],
        [0.21, 0.73],
        [0.14, 0.79],
        [0.21, 0.94],
        [0.16, 1.1],
        [0.06, 1.2],
        [0.08, 1.26],
        [0.0, 1.3],
      ],
      seg,
    ),
    q: lathe(
      [
        [0.0, 0.0],
        [0.37, 0.0],
        [0.37, 0.11],
        [0.28, 0.2],
        [0.18, 0.52],
        [0.15, 0.82],
        [0.25, 0.92],
        [0.18, 0.98],
        [0.26, 1.24],
        [0.19, 1.34],
        [0.09, 1.36],
        [0.09, 1.44],
        [0.0, 1.47],
      ],
      seg,
    ),
    k: lathe(
      [
        [0.0, 0.0],
        [0.39, 0.0],
        [0.39, 0.12],
        [0.29, 0.22],
        [0.19, 0.58],
        [0.16, 0.9],
        [0.27, 1.0],
        [0.2, 1.08],
        [0.25, 1.32],
        [0.16, 1.42],
        [0.06, 1.44],
        [0.06, 1.6],
        [0.13, 1.6],
        [0.13, 1.66],
        [0.05, 1.66],
        [0.05, 1.75],
        [0.0, 1.75],
      ],
      seg,
    ),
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
}

export function createThemeMaterials(theme: VisualTheme, lite = false): ThemeMaterials {
  if (theme === 'dark') {
    // Spatial Obsidian Monolith: brushed warm gold vs glossy obsidian + emerald crystal prism
    return {
      whitePiece: new THREE.MeshStandardMaterial({
        color: 0xdcb464,
        metalness: 0.78,
        roughness: 0.24,
      }),
      blackPiece: new THREE.MeshStandardMaterial({
        color: 0x1a201d,
        metalness: 0.55,
        roughness: 0.26,
      }),
      lightSquare: new THREE.MeshStandardMaterial({
        color: 0xd4cfc4,
        metalness: 0.08,
        roughness: 0.42,
      }),
      darkSquare: new THREE.MeshStandardMaterial({
        color: 0x151e1a,
        metalness: 0.25,
        roughness: 0.35,
      }),
      boardFrame: new THREE.MeshStandardMaterial({
        color: 0x0c110e,
        metalness: 0.45,
        roughness: 0.32,
      }),
      boardTrim: new THREE.MeshStandardMaterial({
        color: 0xc99c46,
        metalness: 0.85,
        roughness: 0.22,
      }),
      crystal: lite
        ? new THREE.MeshStandardMaterial({
            color: 0x26d18c,
            emissive: 0x0b4c32,
            emissiveIntensity: 0.65,
            metalness: 0.3,
            roughness: 0.14,
            transparent: true,
            opacity: 0.88,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0x3ae29c,
            emissive: 0x0b5838,
            emissiveIntensity: 0.55,
            metalness: 0.1,
            roughness: 0.08,
            transmission: 0.52,
            thickness: 1.2,
            ior: 1.5,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
          }),
    }
  }

  // Kinetic Ceramic Daylight: matte warm alabaster ceramic + deep heritage forest-emerald ceramic
  return {
    whitePiece: new THREE.MeshStandardMaterial({
      color: 0xf7f2e8,
      metalness: 0.04,
      roughness: 0.48,
    }),
    blackPiece: new THREE.MeshStandardMaterial({
      color: 0x1b523b,
      metalness: 0.08,
      roughness: 0.42,
    }),
    lightSquare: new THREE.MeshStandardMaterial({
      color: 0xeee6d7,
      metalness: 0.02,
      roughness: 0.62,
    }),
    darkSquare: new THREE.MeshStandardMaterial({
      color: 0x2e644b,
      metalness: 0.05,
      roughness: 0.52,
    }),
    boardFrame: new THREE.MeshStandardMaterial({
      color: 0xe6dfd1,
      metalness: 0.02,
      roughness: 0.56,
    }),
    boardTrim: new THREE.MeshStandardMaterial({
      color: 0xb78834,
      metalness: 0.52,
      roughness: 0.35,
    }),
    crystal: new THREE.MeshStandardMaterial({
      color: 0x176e4a,
      emissive: 0x082a1c,
      emissiveIntensity: 0.12,
      metalness: 0.15,
      roughness: 0.32,
    }),
  }
}

export function disposeThemeMaterials(mats: ThemeMaterials) {
  Object.values(mats).forEach(m => m.dispose())
}
