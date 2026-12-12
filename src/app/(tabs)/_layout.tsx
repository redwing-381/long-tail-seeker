import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import type { ColorValue } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { haptic } from '@/features/ui/haptics'
import { font, usePalette } from '@/features/ui/tokens'

type IconName = 'eye' | 'notifications' | 'time' | 'settings'

function TabIcon({ color, focused, name }: { color: ColorValue; focused: boolean; name: IconName }) {
  return <Ionicons color={color as string} name={focused ? name : `${name}-outline`} size={23} />
}

function icon(name: IconName) {
  return function TabBarIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <TabIcon color={color} focused={focused} name={name} />
  }
}

export default function TabsLayout() {
  const p = usePalette()
  const insets = useSafeAreaInsets()

  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: p.bg },
        tabBarActiveTintColor: p.ink,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: p.faint,
        tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11.5 },
        tabBarStyle: {
          backgroundColor: p.surface,
          borderTopColor: p.border,
          elevation: 0,
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="(watch)" options={{ tabBarIcon: icon('eye'), title: 'Watch' }} />
      <Tabs.Screen name="alerts" options={{ tabBarIcon: icon('notifications'), title: 'Alerts' }} />
      <Tabs.Screen name="history" options={{ tabBarIcon: icon('time'), title: 'History' }} />
      <Tabs.Screen name="settings" options={{ tabBarIcon: icon('settings'), title: 'Settings' }} />
    </Tabs>
  )
}
