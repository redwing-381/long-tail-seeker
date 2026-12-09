import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated'

import { haptic } from '@/features/ui/haptics'
import { Txt } from '@/features/ui/text'
import { motion, radius, usePalette } from '@/features/ui/tokens'

// A segmented control whose thumb slides to the chosen option, with a selection tick.
export function Segmented<T extends string | number>({
  accessibilityLabel,
  onChange,
  options,
  value,
}: {
  accessibilityLabel: string
  onChange: (value: T) => void
  options: { label: string; value: T }[]
  value: T
}) {
  const p = usePalette()
  const [width, setWidth] = useState(0)
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const segment = width ? (width - 8) / options.length : 0
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: withSpring(index * segment, motion.spring) }],
    width: segment,
  }))

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="radiogroup"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ backgroundColor: p.surfaceAlt, borderRadius: radius.pill, flexDirection: 'row', padding: 4 }}
    >
      {segment ? (
        <Animated.View
          style={[
            {
              backgroundColor: p.raised,
              borderRadius: radius.pill,
              bottom: 4,
              elevation: 2,
              left: 4,
              position: 'absolute',
              shadowColor: '#000',
              shadowOpacity: 0.12,
              shadowRadius: 6,
              top: 4,
            },
            thumb,
          ]}
        />
      ) : null}
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            key={String(o.value)}
            onPress={() => {
              if (!active) {
                haptic.select()
                onChange(o.value)
              }
            }}
            style={{ alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 40 }}
          >
            <Txt tone={active ? 'ink' : 'muted'} variant="label">
              {o.label}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}
