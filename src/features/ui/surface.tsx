import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

// The one card style.
export function Card({
  children,
  padded = true,
  style,
  tone = 'default',
}: {
  children: ReactNode
  padded?: boolean
  style?: StyleProp<ViewStyle>
  tone?: 'default' | 'alt' | 'danger'
}) {
  const p = usePalette()
  return (
    <View
      style={[
        {
          backgroundColor: tone === 'alt' ? p.surfaceAlt : tone === 'danger' ? p.brandSoft : p.surface,
          borderColor: tone === 'danger' ? p.brand : p.border,
          borderRadius: radius.lg,
          borderWidth: tone === 'alt' ? 0 : 1,
          gap: 12,
          padding: padded ? 18 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

type PillTone = 'danger' | 'warn' | 'safe' | 'info' | 'neutral'

export function Pill({
  icon,
  label,
  tone = 'neutral',
}: {
  icon?: ComponentProps<typeof Ionicons>['name']
  label: string
  tone?: PillTone
}) {
  const p = usePalette()
  const [bg, fg] = {
    danger: [p.brandSoft, p.brandInk],
    info: [p.infoSoft, p.info],
    neutral: [p.surfaceAlt, p.inkSoft],
    safe: [p.safeSoft, p.safe],
    warn: [p.warnSoft, p.warn],
  }[tone]
  return (
    <View
      style={{
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: bg,
        borderRadius: radius.pill,
        flexDirection: 'row',
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 3,
      }}
    >
      {icon ? <Ionicons color={fg} name={icon} size={12} /> : null}
      <Txt style={{ color: fg, fontSize: 12 }} variant="label">
        {label}
      </Txt>
    </View>
  )
}

// Inline notice for warnings and errors inside a screen.
export function Notice({
  children,
  icon,
  title,
  tone = 'warn',
}: {
  children?: ReactNode
  icon?: ComponentProps<typeof Ionicons>['name']
  title: string
  tone?: 'warn' | 'danger' | 'info'
}) {
  const p = usePalette()
  const [bg, fg] = { danger: [p.brandSoft, p.brandInk], info: [p.infoSoft, p.info], warn: [p.warnSoft, p.warn] }[tone]
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.md, flexDirection: 'row', gap: 12, padding: 14 }}>
      <Ionicons
        color={fg}
        name={icon ?? (tone === 'danger' ? 'alert-circle' : tone === 'info' ? 'information-circle' : 'warning')}
        size={20}
      />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ color: fg }} variant="label">
          {title}
        </Txt>
        {typeof children === 'string' ? (
          <Txt tone="soft" variant="caption">
            {children}
          </Txt>
        ) : (
          children
        )}
      </View>
    </View>
  )
}

export function Divider() {
  const p = usePalette()
  return <View style={{ backgroundColor: p.border, height: 1 }} />
}

export function SectionTitle({ children, right }: { children: string; right?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6 }}>
      <Txt tone="muted" variant="overline">
        {children}
      </Txt>
      {right}
    </View>
  )
}
