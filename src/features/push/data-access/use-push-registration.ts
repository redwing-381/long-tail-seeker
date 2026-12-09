import { useStore } from '@nanostores/react'
import * as Notifications from 'expo-notifications'
import { AndroidImportance } from 'expo-notifications'
import { atom } from 'nanostores'
import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'

import { api } from '@/features/api/data-access/api-client'
import { $session } from '@/features/session/data-access/session-store'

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

export const $push = atom<PushRegistration>({ status: 'pending' })

let started = false

// Asks for notification permission once and stores the native FCM device token.
async function registerForPush() {
  if (started || Platform.OS !== 'android') return
  started = true
  try {
    await Notifications.setNotificationChannelAsync(ALERTS_CHANNEL_ID, {
      importance: AndroidImportance.MAX,
      name: 'Exit alerts',
      vibrationPattern: [0, 400, 200, 400],
    })
    const current = await Notifications.getPermissionsAsync()
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted
    if (!granted) {
      $push.set({ status: 'denied' })
      return
    }
    const { data } = await Notifications.getDevicePushTokenAsync()
    if (__DEV__) console.log('[push] fcm token', data)
    $push.set({ status: 'ready', token: String(data) })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (__DEV__) console.warn('[push] registration failed', message)
    started = false
    $push.set({ status: 'error', message })
  }
}

export function usePush() {
  return useStore($push)
}

// Gets the push token, then hands it to the backend (PRD §8 POST /v1/devices) for the
// signed-in wallet. Re-registers when either the session or the token changes.
export function usePushRegistration() {
  const push = useStore($push)
  const session = useStore($session)
  const registered = useRef<string | null>(null)

  useEffect(() => {
    void registerForPush()
  }, [])

  useEffect(() => {
    if (!session || push.status !== 'ready') return
    const key = `${session.session}:${push.token}`
    if (registered.current === key) return
    registered.current = key
    api('POST', '/v1/devices', { pushToken: push.token, platform: 'android' }).catch((e: unknown) => {
      registered.current = null
      if (__DEV__) console.warn('[push] device registration failed', e instanceof Error ? e.message : e)
    })
  }, [push, session])
}
