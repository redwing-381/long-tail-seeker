import type { ReactNode } from 'react'
import { Text, type TextProps, type TextStyle } from 'react-native'

import { font, usePalette, type Palette } from '@/features/ui/tokens'

type Variant = 'display' | 'title' | 'headline' | 'figure' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'overline'
type Tone = 'ink' | 'soft' | 'muted' | 'faint' | 'brand' | 'safe' | 'warn' | 'info' | 'onInk'

const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.6, lineHeight: 38 },
  title: { fontFamily: font.bold, fontSize: 24, letterSpacing: -0.4, lineHeight: 30 },
  headline: { fontFamily: font.bold, fontSize: 17, letterSpacing: -0.2, lineHeight: 22 },
  figure: { fontFamily: font.bold, fontSize: 28, fontVariant: ['tabular-nums'], letterSpacing: -0.5, lineHeight: 34 },
  body: { fontSize: 15, lineHeight: 22 },
  // Row titles match the Manrope headings; plain body text stays in the system font for small-size reading.
  bodyStrong: { fontFamily: font.bold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 18 },
  caption: { fontSize: 12.5, lineHeight: 17 },
  overline: { fontFamily: font.bold, fontSize: 11.5, letterSpacing: 0.8, lineHeight: 14, textTransform: 'uppercase' },
}

function toneColor(p: Palette, tone: Tone) {
  return {
    brand: p.brandInk,
    faint: p.faint,
    info: p.info,
    ink: p.ink,
    muted: p.muted,
    onInk: p.onInk,
    safe: p.safe,
    soft: p.inkSoft,
    warn: p.warn,
  }[tone]
}

export function Txt({
  children,
  style,
  tone = 'ink',
  variant = 'body',
  numeric,
  center,
  ...rest
}: TextProps & {
  children: ReactNode
  tone?: Tone
  variant?: Variant
  numeric?: boolean
  center?: boolean
}) {
  const p = usePalette()
  return (
    <Text
      {...rest}
      style={[
        VARIANTS[variant],
        { color: toneColor(p, tone) },
        numeric ? { fontVariant: ['tabular-nums'] } : null,
        center ? { textAlign: 'center' } : null,
        style,
      ]}
    >
      {children}
    </Text>
  )
}
