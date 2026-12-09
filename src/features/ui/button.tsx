import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { ActivityIndicator, View } from 'react-native'

import type { haptic } from '@/features/ui/haptics'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

type Variant = 'primary' | 'danger' | 'secondary' | 'ghost'
type Size = 'lg' | 'md' | 'sm'

const HEIGHT: Record<Size, number> = { lg: 56, md: 48, sm: 38 }

export function Button({
  accessibilityLabel,
  disabled,
  feedback,
  icon,
  label,
  loading,
  onPress,
  size = 'md',
  variant = 'primary',
  wide = true,
}: {
  accessibilityLabel?: string
  disabled?: boolean
  feedback?: keyof typeof haptic | 'none'
  icon?: ComponentProps<typeof Ionicons>['name']
  label: string
  loading?: boolean
  onPress?: () => void
  size?: Size
  variant?: Variant
  wide?: boolean
}) {
  const p = usePalette()
  // Disabled filled buttons go quiet (a muted track) instead of a washed-out slab.
  const off = disabled && !loading && variant !== 'ghost'
  const bg = off
    ? p.surfaceAlt
    : { danger: p.brand, ghost: 'transparent', primary: p.ink, secondary: p.surfaceAlt }[variant]
  const fg = off ? p.faint : { danger: '#FFFFFF', ghost: p.inkSoft, primary: p.onInk, secondary: p.ink }[variant]

  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      dimWhenDisabled={variant === 'ghost'}
      disabled={disabled || loading}
      feedback={feedback ?? (variant === 'danger' ? 'commit' : 'tap')}
      onPress={onPress}
      style={{
        alignItems: 'center',
        alignSelf: wide ? 'stretch' : 'flex-start',
        backgroundColor: bg,
        borderRadius: radius.pill,
        flexDirection: 'row',
        gap: 8,
        height: HEIGHT[size],
        justifyContent: 'center',
        paddingHorizontal: size === 'sm' ? 16 : 22,
      }}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : icon ? (
        <Ionicons color={fg} name={icon} size={size === 'sm' ? 16 : 19} />
      ) : null}
      <View>
        <Txt style={{ color: fg, fontSize: size === 'sm' ? 14 : 16 }} variant="label">
          {label}
        </Txt>
      </View>
    </PressableScale>
  )
}

export function IconButton({
  accessibilityLabel,
  icon,
  onPress,
  tone = 'default',
}: {
  accessibilityLabel: string
  icon: ComponentProps<typeof Ionicons>['name']
  onPress: () => void
  tone?: 'default' | 'active'
}) {
  const p = usePalette()
  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={6}
      onPress={onPress}
      scaleTo={0.9}
      style={{
        alignItems: 'center',
        backgroundColor: tone === 'active' ? p.ink : p.surfaceAlt,
        borderRadius: radius.pill,
        height: 40,
        justifyContent: 'center',
        width: 40,
      }}
    >
      <Ionicons color={tone === 'active' ? p.onInk : p.ink} name={icon} size={20} />
    </PressableScale>
  )
}
