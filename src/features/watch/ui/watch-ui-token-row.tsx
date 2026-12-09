import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Card } from 'heroui-native/card'
import { Pressable, Text, View } from 'react-native'

import type { TokenRisk } from '@/features/api/data-access/api-types'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { fmtUsd } from '@/features/shell/util/format'
import { WatchUiRiskChip } from '@/features/watch/ui/watch-ui-risk-chip'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'

export function WatchUiTokenRow({ token }: { token: TokenRisk }) {
  const router = useRouter()
  const { mutedColor } = useTheme()
  const watching = [
    token.coverage.devSell && 'dev sells',
    token.coverage.lpRemove && 'liquidity pulls',
    token.coverage.whaleDump && 'big holders',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Pressable
      accessibilityLabel={`${token.symbol}, ${token.riskLevel} risk`}
      accessibilityRole="button"
      onPress={() => router.push({ params: { mint: token.mint }, pathname: '/token/[mint]' })}
    >
      <Card className="flex-row items-center gap-3 p-4">
        <WatchUiTokenAvatar imageUrl={token.imageUrl} symbol={token.symbol} />
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-semibold text-neutral-900 dark:text-white" numberOfLines={1}>
              {token.symbol}
            </Text>
            <WatchUiRiskChip level={token.riskLevel} />
          </View>
          <Text className="text-sm text-neutral-500 dark:text-neutral-400" numberOfLines={1}>
            {watching ? `Watching ${watching}` : 'No live alerts available for this token'}
          </Text>
        </View>
        <View className="items-end gap-1">
          <Text className="text-base font-medium text-neutral-900 dark:text-white">
            {token.valueUsd === null ? 'Not held' : fmtUsd(token.valueUsd)}
          </Text>
          <Ionicons color={mutedColor} name="chevron-forward" size={16} />
        </View>
      </Card>
    </Pressable>
  )
}
