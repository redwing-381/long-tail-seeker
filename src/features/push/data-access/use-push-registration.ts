import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { useEffect, useState } from 'react'
import { Platform } from 'react-native'

export const ALERTS_CHANNEL_ID = 'exit-alerts'

// Show alerts as banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export type PushRegistration =
  | { status: 'pending' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ready'; token: string }

// Asks for notification permission and returns the native FCM device token.
// The token is sent to our backend (PRD §8 POST /v1/devices); the backend sends via FCM v1.
export function usePushRegistration(): PushRegistration {
  const [state, setState] = useState<PushRegistration>({ status: 'pending' })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (Platform.OS !== 'android') return
      await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL_ID, {
        importance: AndroidImportance.MAX,
        name: 'Exit alerts',
        vibrationPattern: [0, 400, 200, 400],
      })
      const current = await Notifications.getPermissionsAsync()
      const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted
      if (!granted) {
        if (!cancelled) setState({ status: 'denied' })
        return
      }
      const { data } = await Notifications.getDevicePushTokenAsync()
      if (__DEV__) console.log('[push] fcm token', data)
      if (!cancelled) setState({ status: 'ready', token: String(data) })
    })().catch((e: unknown) => {
      const message = e instanceof Error ? e.message : String(e)
      if (__DEV__) console.warn('[push] registration failed', message)
      if (!cancelled) setState({ status: 'error', message })
    })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
