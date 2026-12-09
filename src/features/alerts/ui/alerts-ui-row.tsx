import { useRouter } from 'expo-router'
import { Chip } from 'heroui-native/chip'
import { Pressable, Text, View } from 'react-native'

import type { Alert } from '@/features/api/data-access/api-types'
import { SeverityDot } from '@/features/shell/ui/shell-ui-severity-dot'
import { fmtDateTime, timeAgo } from '@/features/shell/util/format'

export function AlertsUiRow({ alert }: { alert: Alert }) {
  const router = useRouter()
  const critical = alert.severity === 'critical'
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ params: { incident: alert.id, mint: alert.mint }, pathname: '/token/[mint]' })}
    >
      <View className="flex-row gap-3 border-b border-neutral-200 py-3 dark:border-neutral-800">
        <SeverityDot critical={critical} offset />
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={2}>
              {alert.title}
            </Text>
            {alert.replay ? (
              <Chip color="accent" size="sm" variant="soft">
                Replay
              </Chip>
            ) : null}
          </View>
          <Text className="text-sm leading-5 text-neutral-600 dark:text-neutral-400" numberOfLines={2}>
            {alert.body}
          </Text>
          <Text className="text-xs text-neutral-500 dark:text-neutral-500">
            {alert.replay ? `Replayed event from ${fmtDateTime(alert.at)}` : timeAgo(alert.at)}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}
