import type { BoardThemeId } from './api'

export type ResolvedBoardThemeId = Exclude<BoardThemeId, 'auto'>

export type BoardThemeSpec = {
  id: BoardThemeId
  label: string
  swatchLight: string
  swatchDark: string
  // 2D CSS variables (engineered for strong piece-vs-square contrast)
  sqLight: string
  sqDark: string
  sqLightCoord: string
  sqDarkCoord: string
  // 3D Procedural Material Spec
  textureKind: 'marble' | 'wood'
  lightHex: string
  lightVein: string
  darkHex: string
  darkVein: string
  whitePiece: number
  whitePieceMetal: number
  whitePieceRough: number
  whiteCollar: number
  blackPiece: number
  blackPieceMetal: number
  blackPieceRough: number
  blackCollar: number
  frameHex: string
  frameColor: number
  trimColor: number
  coordColor: string
  borderLineColor: string
}

export const BOARD_THEMES: BoardThemeSpec[] = [
  {
    id: 'auto',
    label: 'Studio Default',
    swatchLight: '#cfc6b4',
    swatchDark: '#2c473a',
    sqLight: '#d8d0c0',
    sqDark: '#2f5241',
    sqLightCoord: '#254234',
    sqDarkCoord: '#e7e0d2',
    textureKind: 'marble',
    lightHex: '#cfc6b4',
    lightVein: '#9e9482',
    darkHex: '#2c473a',
    darkVein: '#537a67',
    whitePiece: 0xfff3d1,
    whitePieceMetal: 0.42,
    whitePieceRough: 0.22,
    whiteCollar: 0x262f2b,
    blackPiece: 0x111618,
    blackPieceMetal: 0.38,
    blackPieceRough: 0.2,
    blackCollar: 0xe6be68,
    frameHex: '#101714',
    frameColor: 0x101714,
    trimColor: 0xd9aa4f,
    coordColor: 'rgba(232, 194, 114, 0.85)',
    borderLineColor: 'rgba(217, 167, 76, 0.58)',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Gold',
    swatchLight: '#cfc6b4',
    swatchDark: '#2b4237',
    sqLight: '#d6cebe',
    sqDark: '#2d473a',
    sqLightCoord: '#22382d',
    sqDarkCoord: '#e6dfd1',
    textureKind: 'marble',
    lightHex: '#cfc6b4',
    lightVein: '#9b917f',
    darkHex: '#2b4237',
    darkVein: '#527564',
    whitePiece: 0xfff2cc,
    whitePieceMetal: 0.45,
    whitePieceRough: 0.22,
    whiteCollar: 0x222926,
    blackPiece: 0x101417,
    blackPieceMetal: 0.4,
    blackPieceRough: 0.19,
    blackCollar: 0xe6be68,
    frameHex: '#0d1310',
    frameColor: 0x0d1310,
    trimColor: 0xd9aa4f,
    coordColor: 'rgba(235, 198, 120, 0.85)',
    borderLineColor: 'rgba(217, 167, 76, 0.6)',
  },
  {
    id: 'walnut',
    label: 'Classic Walnut',
    swatchLight: '#e3cba7',
    swatchDark: '#82502e',
    sqLight: '#e6cfa9',
    sqDark: '#875330',
    sqLightCoord: '#5e371d',
    sqDarkCoord: '#f4e5cc',
    textureKind: 'wood',
    lightHex: '#dfC59e',
    lightVein: '#ba9668',
    darkHex: '#7d4c2a',
    darkVein: '#4d2b14',
    whitePiece: 0xfffaf0,
    whitePieceMetal: 0.06,
    whitePieceRough: 0.26,
    whiteCollar: 0x452815,
    blackPiece: 0x1c100a,
    blackPieceMetal: 0.16,
    blackPieceRough: 0.24,
    blackCollar: 0xdcb268,
    frameHex: '#3b2111',
    frameColor: 0x3b2111,
    trimColor: 0xc99642,
    coordColor: 'rgba(246, 232, 206, 0.86)',
    borderLineColor: 'rgba(201, 150, 66, 0.52)',
  },
  {
    id: 'emerald',
    label: 'Tournament Emerald',
    swatchLight: '#dfe3cc',
    swatchDark: '#2f7a57',
    sqLight: '#e3e7d1',
    sqDark: '#2e7856',
    sqLightCoord: '#1d543a',
    sqDarkCoord: '#eff3e2',
    textureKind: 'marble',
    lightHex: '#dce0ca',
    lightVein: '#b5bc9f',
    darkHex: '#2c7553',
    darkVein: '#55a37e',
    whitePiece: 0xffffff,
    whitePieceMetal: 0.08,
    whitePieceRough: 0.22,
    whiteCollar: 0x1b3328,
    blackPiece: 0x111915,
    blackPieceMetal: 0.26,
    blackPieceRough: 0.2,
    blackCollar: 0xcde3d6,
    frameHex: '#133023',
    frameColor: 0x133023,
    trimColor: 0xc4d4cb,
    coordColor: 'rgba(232, 245, 237, 0.85)',
    borderLineColor: 'rgba(196, 212, 203, 0.48)',
  },
  {
    id: 'midnight',
    label: 'Royal Midnight',
    swatchLight: '#c8d6e8',
    swatchDark: '#2d4e78',
    sqLight: '#cedced',
    sqDark: '#2f527d',
    sqLightCoord: '#1d3654',
    sqDarkCoord: '#e6effa',
    textureKind: 'marble',
    lightHex: '#c6d5e6',
    lightVein: '#8fa7c4',
    darkHex: '#2b4c75',
    darkVein: '#567eb0',
    whitePiece: 0xffffff,
    whitePieceMetal: 0.16,
    whitePieceRough: 0.19,
    whiteCollar: 0x17263b,
    blackPiece: 0x0d1522,
    blackPieceMetal: 0.44,
    blackPieceRough: 0.19,
    blackCollar: 0xa7c7eb,
    frameHex: '#0f1c2e',
    frameColor: 0x0f1c2e,
    trimColor: 0x94b4d8,
    coordColor: 'rgba(202, 222, 245, 0.86)',
    borderLineColor: 'rgba(148, 180, 216, 0.48)',
  },
  {
    id: 'gallery',
    label: 'Gallery Marble',
    swatchLight: '#d8e0e8',
    swatchDark: '#47596b',
    sqLight: '#dce3eb',
    sqDark: '#495b6e',
    sqLightCoord: '#2c3947',
    sqDarkCoord: '#edf2f7',
    textureKind: 'marble',
    lightHex: '#d5dde6',
    lightVein: '#a6b4c4',
    darkHex: '#46586b',
    darkVein: '#778ba1',
    whitePiece: 0xffffff,
    whitePieceMetal: 0.08,
    whitePieceRough: 0.2,
    whiteCollar: 0x263240,
    blackPiece: 0x11171f,
    blackPieceMetal: 0.3,
    blackPieceRough: 0.2,
    blackCollar: 0xd1dce8,
    frameHex: '#e2e8f0',
    frameColor: 0xe2e8f0,
    trimColor: 0x94a3b8,
    coordColor: 'rgba(15, 23, 42, 0.78)',
    borderLineColor: 'rgba(51, 65, 85, 0.34)',
  },
]

export function resolveBoardTheme(
  boardTheme: BoardThemeId | string | undefined,
  appTheme: 'dark' | 'light',
): BoardThemeSpec {
  const id: ResolvedBoardThemeId =
    !boardTheme || boardTheme === 'auto'
      ? appTheme === 'dark'
        ? 'obsidian'
        : 'gallery'
      : (boardTheme as ResolvedBoardThemeId)
  return BOARD_THEMES.find(t => t.id === id) ?? BOARD_THEMES[1]
}
