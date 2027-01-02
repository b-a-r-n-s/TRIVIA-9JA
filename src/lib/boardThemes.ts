import type { BoardThemeId } from './api'

export type ResolvedBoardThemeId = Exclude<BoardThemeId, 'auto'>

export type BoardThemeSpec = {
  id: BoardThemeId
  label: string
  swatchLight: string
  swatchDark: string
  // 2D CSS variables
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
  blackPiece: number
  blackPieceMetal: number
  blackPieceRough: number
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
    swatchLight: '#d7d2c6',
    swatchDark: '#1c2b23',
    sqLight: '#e5dfd2',
    sqDark: '#253d31',
    sqLightCoord: '#253d31',
    sqDarkCoord: '#e5dfd2',
    textureKind: 'marble',
    lightHex: '#d7d2c6',
    lightVein: '#9a9384',
    darkHex: '#131b17',
    darkVein: '#4e6c5c',
    whitePiece: 0xe7c275,
    whitePieceMetal: 0.88,
    whitePieceRough: 0.19,
    blackPiece: 0x181f1b,
    blackPieceMetal: 0.62,
    blackPieceRough: 0.18,
    frameHex: '#0c110e',
    frameColor: 0x0b100d,
    trimColor: 0xd9aa4f,
    coordColor: 'rgba(217, 167, 76, 0.72)',
    borderLineColor: 'rgba(217, 167, 76, 0.58)',
  },
  {
    id: 'obsidian',
    label: 'Obsidian Gold',
    swatchLight: '#d7d2c6',
    swatchDark: '#131b17',
    sqLight: '#e4dfd3',
    sqDark: '#1d2722',
    sqLightCoord: '#1d2722',
    sqDarkCoord: '#e4dfd3',
    textureKind: 'marble',
    lightHex: '#d7d2c6',
    lightVein: '#9a9384',
    darkHex: '#131b17',
    darkVein: '#4e6c5c',
    whitePiece: 0xe7c275,
    whitePieceMetal: 0.88,
    whitePieceRough: 0.19,
    blackPiece: 0x181f1b,
    blackPieceMetal: 0.62,
    blackPieceRough: 0.18,
    frameHex: '#0c110e',
    frameColor: 0x0b100d,
    trimColor: 0xd9aa4f,
    coordColor: 'rgba(217, 167, 76, 0.74)',
    borderLineColor: 'rgba(217, 167, 76, 0.58)',
  },
  {
    id: 'walnut',
    label: 'Classic Walnut',
    swatchLight: '#eedbc0',
    swatchDark: '#7a4b2a',
    sqLight: '#f0dec2',
    sqDark: '#865331',
    sqLightCoord: '#6e4022',
    sqDarkCoord: '#f0dec2',
    textureKind: 'wood',
    lightHex: '#ebd6b6',
    lightVein: '#c9a67a',
    darkHex: '#6c3f21',
    darkVein: '#3e210d',
    whitePiece: 0xfbf4e4,
    whitePieceMetal: 0.08,
    whitePieceRough: 0.28,
    blackPiece: 0x2b180e,
    blackPieceMetal: 0.14,
    blackPieceRough: 0.26,
    frameHex: '#3c2212',
    frameColor: 0x3b2111,
    trimColor: 0xc99642,
    coordColor: 'rgba(240, 222, 194, 0.78)',
    borderLineColor: 'rgba(201, 150, 66, 0.5)',
  },
  {
    id: 'emerald',
    label: 'Tournament Emerald',
    swatchLight: '#eeeed2',
    swatchDark: '#266b4d',
    sqLight: '#eff0dc',
    sqDark: '#2b7353',
    sqLightCoord: '#2b7353',
    sqDarkCoord: '#eff0dc',
    textureKind: 'marble',
    lightHex: '#eef0df',
    lightVein: '#c7ccb5',
    darkHex: '#1f6144',
    darkVein: '#469170',
    whitePiece: 0xf9faf5,
    whitePieceMetal: 0.08,
    whitePieceRough: 0.26,
    blackPiece: 0x16221c,
    blackPieceMetal: 0.28,
    blackPieceRough: 0.22,
    frameHex: '#112a1f',
    frameColor: 0x112a1f,
    trimColor: 0xc4d4cb,
    coordColor: 'rgba(226, 240, 232, 0.76)',
    borderLineColor: 'rgba(196, 212, 203, 0.45)',
  },
  {
    id: 'midnight',
    label: 'Royal Midnight',
    swatchLight: '#dce6f2',
    swatchDark: '#1f3654',
    sqLight: '#dee7f2',
    sqDark: '#233b5c',
    sqLightCoord: '#233b5c',
    sqDarkCoord: '#dee7f2',
    textureKind: 'marble',
    lightHex: '#dce5f0',
    lightVein: '#9db1c9',
    darkHex: '#1a2f4d',
    darkVein: '#436794',
    whitePiece: 0xeef4fb,
    whitePieceMetal: 0.22,
    whitePieceRough: 0.2,
    blackPiece: 0x0f1a2b,
    blackPieceMetal: 0.55,
    blackPieceRough: 0.2,
    frameHex: '#0d1726',
    frameColor: 0x0d1726,
    trimColor: 0x94b4d8,
    coordColor: 'rgba(186, 210, 236, 0.76)',
    borderLineColor: 'rgba(148, 180, 216, 0.45)',
  },
  {
    id: 'gallery',
    label: 'Gallery Marble',
    swatchLight: '#f5f7fa',
    swatchDark: '#334150',
    sqLight: '#f1f5f9',
    sqDark: '#334150',
    sqLightCoord: '#334150',
    sqDarkCoord: '#f1f5f9',
    textureKind: 'marble',
    lightHex: '#f5f7fa',
    lightVein: '#cbd5e1',
    darkHex: '#334150',
    darkVein: '#64748b',
    whitePiece: 0xe6ecf2,
    whitePieceMetal: 0.14,
    whitePieceRough: 0.24,
    blackPiece: 0x1a222c,
    blackPieceMetal: 0.34,
    blackPieceRough: 0.22,
    frameHex: '#e6ebf1',
    frameColor: 0xe6ebf1,
    trimColor: 0xb8c4d1,
    coordColor: 'rgba(15, 23, 42, 0.65)',
    borderLineColor: 'rgba(51, 65, 85, 0.28)',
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
