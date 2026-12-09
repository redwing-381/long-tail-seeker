import { useEffect, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  FadeInDown,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { motion, radius, usePalette } from '@/features/ui/tokens'

// A screen's blocks rise into place once, in order, when the screen opens. Nothing
// animates because the page scrolled.
export function Enter({
  children,
  index = 0,
  style,
}: {
  children: ReactNode
  index?: number
  style?: StyleProp<ViewStyle>
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(index * motion.stagger)
        .duration(380)
        .easing(Easing.out(Easing.cubic))
        .withInitialValues({ transform: [{ translateY: 14 }] })
        .reduceMotion(ReduceMotion.System)}
      style={style}
    >
      {children}
    </Animated.View>
  )
}

// Rows that slide into their new place when the list changes.
export const listLayout = LinearTransition.springify().damping(20).stiffness(180).reduceMotion(ReduceMotion.System)

// A live indicator: a solid dot with a ring that keeps breathing out.
export function PulseDot({ color, size = 8 }: { color: string; size?: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false))
  }, [t])
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - t.get()),
    transform: [{ scale: 1 + t.get() * 1.8 }],
  }))
  return (
    <View style={{ alignItems: 'center', height: size * 2.6, justifyContent: 'center', width: size * 2.6 }}>
      <Animated.View
        style={[{ backgroundColor: color, borderRadius: size, height: size, position: 'absolute', width: size }, ring]}
      />
      <View style={{ backgroundColor: color, borderRadius: size, height: size, width: size }} />
    </View>
  )
}

// A bar that eases to its new value.
export function ProgressBar({ color, value }: { color?: string; value: number }) {
  const p = usePalette()
  const width = useSharedValue(0)
  useEffect(() => {
    width.set(withTiming(Math.max(0, Math.min(1, value)), { duration: 420, easing: Easing.out(Easing.cubic) }))
  }, [value, width])
  const bar = useAnimatedStyle(() => ({ width: `${width.get() * 100}%` }))
  return (
    <View style={{ backgroundColor: p.surfaceAlt, borderRadius: radius.pill, height: 6, overflow: 'hidden' }}>
      <Animated.View style={[{ backgroundColor: color ?? p.ink, borderRadius: radius.pill, height: 6 }, bar]} />
    </View>
  )
}

// One gentle shake, for a field or card that was refused.
export function useShake() {
  const x = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }))
  const shake = () =>
    x.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 70 }),
        withTiming(-5, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      ),
    )
  return { shake, style }
}

// A one-time attention flash, used when a push opens a specific incident.
export function useFlash(active: boolean) {
  const o = useSharedValue(0)
  useEffect(() => {
    if (active)
      o.set(withDelay(250, withSequence(withTiming(1, { duration: 260 }), withTiming(0.35, { duration: 900 }))))
  }, [active, o])
  return useAnimatedStyle(() => ({ opacity: o.get() }))
}

// Loading placeholder that breathes.
export function Skeleton({
  height = 16,
  style,
  width = '100%',
}: {
  height?: number
  style?: StyleProp<ViewStyle>
  width?: number | `${number}%`
}) {
  const p = usePalette()
  const o = useSharedValue(0.5)
  useEffect(() => {
    o.set(withRepeat(withTiming(1, { duration: 800 }), -1, true))
  }, [o])
  const anim = useAnimatedStyle(() => ({ opacity: o.get() }))
  return (
    <Animated.View style={[{ backgroundColor: p.surfaceAlt, borderRadius: radius.sm, height, width }, anim, style]} />
  )
}
