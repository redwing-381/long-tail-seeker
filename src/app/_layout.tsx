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
    <Stack
      screenOptions={{
        ...navigationHeaderOptions,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="token/[mint]" options={{ title: '' }} />
      <Stack.Screen
        name="exit/[mint]"
        options={{ animation: 'slide_from_bottom', presentation: 'modal', title: 'Sell' }}
      />
    </Stack>
  )
}
