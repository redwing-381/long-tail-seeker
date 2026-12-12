import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { View } from 'react-native'

import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'

// A settings-style row: icon tile, title and detail, and a value or chevron.
export function ListRow({
  accessibilityRole = 'button',
  detail,
  icon,
  iconTone = 'neutral',
  onPress,
  right,
  title,
}: {
  accessibilityRole?: 'button' | 'link'
  detail?: string
  icon: ComponentProps<typeof Ionicons>['name']
  iconTone?: 'neutral' | 'brand' | 'safe' | 'info'
  onPress?: () => void
  right?: ReactNode
  title: string
}) {
  const p = usePalette()
  const [bg, fg] = {
    brand: [p.brandSoft, p.brand],
    info: [p.infoSoft, p.info],
    neutral: [p.surfaceAlt, p.inkSoft],
    safe: [p.safeSoft, p.safe],
  }[iconTone]
  const body = (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14, minHeight: 56, paddingVertical: 10 }}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: bg,
          borderRadius: radius.sm,
          height: 36,
          justifyContent: 'center',
          width: 36,
        }}
      >
        <Ionicons color={fg} name={icon} size={19} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="bodyStrong">{title}</Txt>
        {detail ? (
          <Txt numberOfLines={2} tone="muted" variant="caption">
            {detail}
          </Txt>
        ) : null}
      </View>
      {right ?? (onPress ? <Ionicons color={p.faint} name="chevron-forward" size={18} /> : null)}
    </View>
  )
  if (!onPress) return body
  return (
    <PressableScale
      accessibilityHint={detail}
      accessibilityLabel={title}
      accessibilityRole={accessibilityRole}
      onPress={onPress}
      scaleTo={0.985}
    >
      {body}
    </PressableScale>
  )
}
