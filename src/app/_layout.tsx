import '../global.css'

import { Stack } from 'expo-router/stack'

import { useNotificationRouting } from '@/features/alerts/data-access/use-notification-routing'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { usePushRegistration } from '@/features/push/data-access/use-push-registration'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  return (
    <AppProviders>
      <RootStack />
    </AppProviders>
  )
}

function RootStack() {
  const { backgroundColor, navigationHeaderOptions } = useTheme()
  usePushRegistration()
  useNotificationRouting()

  return (
    <Stack screenOptions={{ ...navigationHeaderOptions, contentStyle: { backgroundColor } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="token/[mint]" options={{ title: 'Token' }} />
      <Stack.Screen name="exit/[mint]" options={{ presentation: 'modal', title: 'Exit' }} />
    </Stack>
  )
}
