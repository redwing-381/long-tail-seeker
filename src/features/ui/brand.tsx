import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import Svg, { Circle, G, Path } from 'react-native-svg'

import { motion, usePalette } from '@/features/ui/tokens'

// The Exit Alarm mark: an alarm ring with an exit arrow breaking out of it.
// Same geometry as the app icon (assets/images/icon.png).
export function Logo({ arrow, ring, size = 28 }: { arrow?: string; ring?: string; size?: number }) {
  const p = usePalette()
  const r = ring ?? p.brand
  const a = arrow ?? p.ink
  return (
    <Svg height={size} viewBox="4 8 92 84" width={size}>
      <G transform="translate(2.5 2)">
        <Path d="M52.44 26.11 A28 28 0 1 0 77.89 51.56" fill="none" stroke={r} strokeLinecap="round" strokeWidth={9} />
        <Path d="M50 54 L78 26" stroke={a} strokeLinecap="round" strokeWidth={9} />
        <Path
          d="M62 24.5 L79.5 24.5 L79.5 42"
          fill="none"
          stroke={a}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={9}
        />
        <Path d="M26.5 21 L20.5 14.5 M18 30.5 L10 26.5" stroke={r} strokeLinecap="round" strokeWidth={6} />
      </G>
    </Svg>
  )
}

function Ring({ delay, size, color }: { delay: number; size: number; color: string }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(
      withDelay(
        delay,
        withRepeat(
          withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
          -1,
          false,
        ),
      ),
    )
  }, [delay, t])
  const style = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - t.get()),
    transform: [{ scale: 0.55 + t.get() * 0.65 }],
  }))
  return (
    <Animated.View
      style={[
        {
          borderColor: color,
          borderRadius: size / 2,
          borderWidth: 1.5,
          height: size,
          position: 'absolute',
          width: size,
        },
        style,
      ]}
    />
  )
}

// Sign-in hero: the mark pops in, then sends out radar pulses, like an alarm on watch.
export function AlarmHero({ size = 220 }: { size?: number }) {
  const p = usePalette()
  const pop = useSharedValue(0)
  useEffect(() => {
    pop.set(withDelay(120, withSpring(1, { ...motion.spring, damping: 12 })))
  }, [pop])
  const mark = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.4),
    transform: [{ scale: 0.6 + pop.get() * 0.4 }],
  }))

  return (
    <View style={{ alignItems: 'center', height: size, justifyContent: 'center', width: size }}>
      <Ring color={p.brand} delay={0} size={size} />
      <Ring color={p.brand} delay={870} size={size} />
      <Ring color={p.brand} delay={1740} size={size} />
      <Animated.View
        style={[
          {
            alignItems: 'center',
            backgroundColor: p.brandSoft,
            borderRadius: size * 0.22,
            height: size * 0.44,
            justifyContent: 'center',
            width: size * 0.44,
          },
          mark,
        ]}
      >
        <Logo size={size * 0.3} />
      </Animated.View>
    </View>
  )
}

const AnimatedPath = Animated.createAnimatedComponent(Path)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)

// A success check that draws itself: the circle sweeps round, then the tick strokes in.
export function CheckDraw({ color, size = 72 }: { color: string; size?: number }) {
  const circle = useSharedValue(0)
  const tick = useSharedValue(0)
  useEffect(() => {
    circle.set(withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }))
    tick.set(withDelay(380, withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) })))
  }, [circle, tick])
  const C = 2 * Math.PI * 30
  const circleProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - circle.get()) }))
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: 40 * (1 - tick.get()) }))
  return (
    <Svg height={size} viewBox="0 0 72 72" width={size}>
      <AnimatedCircle
        animatedProps={circleProps}
        cx={36}
        cy={36}
        fill="none"
        r={30}
        rotation={-90}
        origin="36, 36"
        stroke={color}
        strokeDasharray={`${C} ${C}`}
        strokeLinecap="round"
        strokeWidth={5}
      />
      <AnimatedPath
        animatedProps={tickProps}
        d="M24 37 L32.5 45.5 L49 28"
        fill="none"
        stroke={color}
        strokeDasharray="40 40"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={5}
      />
    </Svg>
  )
}
