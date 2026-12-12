import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'

import { haptic } from '@/features/ui/haptics'
import { motion } from '@/features/ui/tokens'

// Every tappable thing answers the finger: it settles in a little on press and springs back.
export function PressableScale({
  children,
  dimWhenDisabled = true,
  disabled,
  feedback = 'tap',
  onPress,
  scaleTo = 0.97,
  style,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode
  dimWhenDisabled?: boolean
  feedback?: keyof typeof haptic | 'none'
  scaleTo?: number
  style?: StyleProp<ViewStyle>
}) {
  const pressed = useSharedValue(0)
  const animated = useAnimatedStyle(() => ({
    opacity: disabled && dimWhenDisabled ? 0.5 : 1,
    transform: [{ scale: 1 - pressed.get() * (1 - scaleTo) }],
  }))

  return (
    <Pressable
      {...rest}
      // Screen readers say "disabled" too, not just the dimmed look.
      accessibilityState={{ ...rest.accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      onPress={(e) => {
        if (feedback !== 'none') haptic[feedback]()
        onPress?.(e)
      }}
      onPressIn={() => pressed.set(withSpring(1, motion.spring))}
      onPressOut={() => pressed.set(withSpring(0, motion.spring))}
    >
      <Animated.View style={[style, animated]}>{children}</Animated.View>
    </Pressable>
  )
}
