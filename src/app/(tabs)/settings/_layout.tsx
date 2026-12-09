import { Stack } from 'expo-router/stack'

import { useTheme } from '@/features/shell/data-access/use-theme'

export default function SettingsLayout() {
  const { navigationHeaderOptions } = useTheme()
  return (
    <Stack screenOptions={{ gestureEnabled: true, ...navigationHeaderOptions, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Settings' }} />
      <Stack.Screen name="demo" options={{ title: 'Demo replay' }} />
      <Stack.Screen name="cluster" options={{ title: 'Network' }} />
    </Stack>
  )
}
