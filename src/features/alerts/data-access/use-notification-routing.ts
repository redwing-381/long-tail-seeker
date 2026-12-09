import { useQueryClient } from '@tanstack/react-query'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'

// Push data (PRD §8): { incidentId, mint, rule, replay }. FCM puts it in content.data;
// older paths only expose it on the remote message, so read both.
function pushData(notification: Notifications.Notification): Record<string, unknown> {
  const content = notification.request.content.data
  if (content && typeof content === 'object' && 'mint' in content) return content
  const trigger = notification.request.trigger as { remoteMessage?: { data?: Record<string, unknown> } } | null
  return trigger?.remoteMessage?.data ?? {}
}

// Tapping an alert opens that token's incident timeline (F3 step 1). An alert that
// arrives while the app is open refreshes the feed and the token screen.
export function useNotificationRouting() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const response = Notifications.useLastNotificationResponse()
  const handled = useRef<string | null>(null)

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
    const id = response.notification.request.identifier
    if (handled.current === id) return
    handled.current = id
    const data = pushData(response.notification)
    if (typeof data.mint !== 'string') return
    const incident = typeof data.incidentId === 'string' ? data.incidentId : undefined
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
    router.push({ params: { incident, mint: data.mint }, pathname: '/token/[mint]' })
  }, [queryClient, response, router])

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      const data = pushData(notification)
      void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      if (typeof data.mint === 'string') void queryClient.invalidateQueries({ queryKey: ['token', data.mint] })
    })
    return () => sub.remove()
  }, [queryClient])
}
