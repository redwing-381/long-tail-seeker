// Exit Alarm design tokens. One system for every screen: a calm surface, red only for
// danger and the exit, green for safe, amber for warnings.
import { useTheme } from '@/features/shell/data-access/use-theme'

export type Palette = {
  bg: string
  surface: string
  surfaceAlt: string
  // Something lifted off a surfaceAlt track (segmented thumb).
  raised: string
  border: string
  ink: string
  inkSoft: string
  muted: string
  faint: string
  onInk: string
  brand: string
  brandSoft: string
  brandInk: string
  safe: string
  safeSoft: string
  warn: string
  warnSoft: string
  info: string
  infoSoft: string
  overlay: string
}

const dark: Palette = {
  bg: '#0B0D10',
  surface: '#14171C',
  surfaceAlt: '#1B1F26',
  raised: '#2C323C',
  border: '#232831',
  ink: '#F4F5F7',
  inkSoft: '#C9CDD4',
  muted: '#8B93A1',
  faint: '#808896', // 4.6:1 on surfaceAlt (WCAG AA)
  onInk: '#0B0D10',
  brand: '#FF4D3D',
  brandSoft: '#2A1412',
  brandInk: '#FF8A7E',
  safe: '#2FD07A',
  safeSoft: '#0F2A1C',
  warn: '#F5B83D',
  warnSoft: '#2B2210',
  info: '#6CA8FF',
  infoSoft: '#142236',
  overlay: 'rgba(0,0,0,0.55)',
}

const light: Palette = {
  bg: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF0F3',
  raised: '#FFFFFF',
  border: '#E3E6EA',
  ink: '#0E1116',
  inkSoft: '#2C323B',
  muted: '#646C78',
  faint: '#687079', // 4.6:1 on bg (WCAG AA)
  onInk: '#FFFFFF',
  brand: '#C92E23', // 4.7:1 on brandSoft
  brandSoft: '#FDECEA',
  brandInk: '#B42318',
  safe: '#0F7F4C', // 4.5:1 on safeSoft
  safeSoft: '#E6F6EE',
  warn: '#986414', // 4.6:1 on warnSoft
  warnSoft: '#FDF3E1',
  info: '#2563EB',
  infoSoft: '#E8F0FE',
  overlay: 'rgba(14,17,22,0.4)',
}

export function usePalette(): Palette & { isDark: boolean } {
  const { isDark } = useTheme()
  return { ...(isDark ? dark : light), isDark }
}

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const

// Manrope (embedded at build time by the expo-font plugin) for headings and figures;
// the system face for body text.
export const font = {
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
} as const

export const motion = {
  spring: { damping: 18, mass: 0.6, stiffness: 260 },
  springSoft: { damping: 20, mass: 0.8, stiffness: 160 },
  stagger: 55,
} as const
