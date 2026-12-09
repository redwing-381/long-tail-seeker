import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { haptic } from '@/features/ui/haptics'
import { Txt } from '@/features/ui/text'
import { motion, radius, usePalette } from '@/features/ui/tokens'

const HEIGHT = 60
const KNOB = 52
const PAD = 4

// An irreversible action takes a deliberate slide, not a tap. Halfway gives a tick;
// the end gives a heavy commit buzz and fires onConfirm. Screen readers get a plain
// "activate" action instead of the gesture.
export function SlideToConfirm({
  busy,
  busyLabel,
  disabled,
  label,
  onConfirm,
}: {
  busy?: boolean
  busyLabel?: string
  disabled?: boolean
  label: string
  onConfirm: () => void
}) {
  const p = usePalette()
  const [width, setWidth] = useState(0)
  const x = useSharedValue(0)
  const passedHalf = useSharedValue(0)
  const max = Math.max(0, width - KNOB - PAD * 2)

  const confirm = () => {
    haptic.commit()
    onConfirm()
  }

  const pan = usePanGesture({
    enabled: !disabled && !busy,
    onDeactivate: () => {
      'worklet'
      if (max > 0 && x.get() >= max * 0.92) {
        x.set(withSpring(max, motion.spring))
        scheduleOnRN(confirm)
      } else {
        x.set(withSpring(0, motion.spring))
      }
      passedHalf.set(0)
    },
    onUpdate: (e) => {
      'worklet'
      const next = Math.max(0, Math.min(max, e.translationX))
      x.set(next)
      if (passedHalf.get() === 0 && next > max * 0.5) {
        passedHalf.set(1)
        scheduleOnRN(haptic.tick)
      }
    },
  })

  // Back to the start once the wallet step is over.
  useEffect(() => {
    if (!busy) x.set(withSpring(0, motion.spring))
  }, [busy, x])

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  const fill = useAnimatedStyle(() => ({ width: x.get() + KNOB + PAD }))
  const text = useAnimatedStyle(() => ({ opacity: max ? interpolate(x.get(), [0, max * 0.6], [1, 0], 'clamp') : 1 }))

  return (
    <View
      accessibilityActions={[{ label, name: 'activate' }]}
      accessibilityLabel={label}
      accessibilityRole="adjustable"
      accessibilityState={{ busy, disabled }}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate' && !disabled && !busy) confirm()
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        backgroundColor: disabled ? p.surfaceAlt : p.brandSoft,
        borderRadius: radius.pill,
        height: HEIGHT,
        justifyContent: 'center',
        opacity: disabled ? 0.6 : 1,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[
          {
            backgroundColor: p.brand,
            borderRadius: radius.pill,
            bottom: 0,
            left: 0,
            opacity: 0.22,
            position: 'absolute',
            top: 0,
          },
          fill,
        ]}
      />
      <Animated.View style={[{ alignItems: 'center', paddingLeft: KNOB }, text]}>
        <Txt style={{ color: disabled ? p.muted : p.brandInk }} variant="label">
          {busy ? (busyLabel ?? label) : label}
        </Txt>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            {
              alignItems: 'center',
              backgroundColor: disabled ? p.faint : p.brand,
              borderRadius: radius.pill,
              height: KNOB,
              justifyContent: 'center',
              left: PAD,
              position: 'absolute',
              width: KNOB,
            },
            knob,
          ]}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons color="#FFFFFF" name="arrow-forward" size={24} />}
        </Animated.View>
      </GestureDetector>
    </View>
  )
}
