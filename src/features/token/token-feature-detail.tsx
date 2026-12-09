import { Stack, useRouter } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Spinner } from 'heroui-native/spinner'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ShellUiMessage } from '@/features/shell/ui/shell-ui-message'
import { fmtUsd } from '@/features/shell/util/format'
import { TokenUiIncident } from '@/features/token/ui/token-ui-incident'
import { TokenUiCoverageCard, TokenUiRiskCard } from '@/features/token/ui/token-ui-risk-card'
import { useRemoveToken, useToken } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'
import { formatError } from '@/features/wallet/util/format-error'

// F3 step 1: the incident timeline for one token, with its risk profile and the exit.
export function TokenFeatureDetail({ incidentId, mint }: { incidentId?: string; mint: string }) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const token = useToken(mint)
  const remove = useRemoveToken()
  const data = token.data

  if (token.isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <Spinner />
      </View>
    )
  }
  if (!data) {
    return (
      <View className="flex-1 bg-white dark:bg-black">
        <ShellUiMessage
          action={() => void token.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load this token"
        >
          {formatError(token.error)}
        </ShellUiMessage>
      </View>
    )
  }

  const events = data.events
  return (
    <View className="flex-1 bg-white dark:bg-black">
      <Stack.Screen options={{ title: data.symbol }} />
      <ScrollView
        contentContainerClassName="gap-4 px-4 py-3"
        refreshControl={<RefreshControl onRefresh={() => void token.refetch()} refreshing={token.isRefetching} />}
      >
        <View className="flex-row items-center gap-3">
          <WatchUiTokenAvatar imageUrl={data.imageUrl} size={52} symbol={data.symbol} />
          <View className="flex-1">
            <Text className="text-2xl font-bold text-neutral-900 dark:text-white" numberOfLines={1}>
              {data.name}
            </Text>
            <Text className="text-sm text-neutral-500 dark:text-neutral-400">
              {data.symbol} · {fmtUsd(data.priceUsd)}
              {data.valueUsd !== null ? ` · you hold ${fmtUsd(data.valueUsd)}` : ''}
            </Text>
          </View>
        </View>

        <Text className="pt-2 text-lg font-semibold text-neutral-900 dark:text-white">Incidents</Text>
        {events.length === 0 ? (
          <Text className="text-sm leading-5 text-neutral-500 dark:text-neutral-400">
            Nothing yet. You’ll get a push the moment the developer sells or liquidity is pulled.
          </Text>
        ) : (
          events.map((e) => <TokenUiIncident highlighted={e.id === incidentId} incident={e} key={e.id} />)
        )}

        <TokenUiRiskCard token={data} />
        <TokenUiCoverageCard token={data} />

        <Button
          isDisabled={remove.isPending}
          onPress={() => remove.mutate(mint, { onSuccess: () => router.back() })}
          size="sm"
          variant="ghost"
        >
          {remove.isPending ? 'Removing…' : 'Stop watching this token'}
        </Button>
      </ScrollView>
      <View
        className="border-t border-neutral-200 bg-white px-4 pt-3 dark:border-neutral-800 dark:bg-black"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button onPress={() => router.push({ params: { mint }, pathname: '/exit/[mint]' })} size="lg" variant="danger">
          Exit now
        </Button>
      </View>
    </View>
  )
}
