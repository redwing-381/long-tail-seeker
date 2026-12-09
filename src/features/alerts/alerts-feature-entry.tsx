import { Spinner } from 'heroui-native/spinner'
import { FlatList, RefreshControl, Text, View } from 'react-native'

import { useAlerts } from '@/features/alerts/data-access/use-alerts'
import { AlertsUiRow } from '@/features/alerts/ui/alerts-ui-row'
import { useSession } from '@/features/session/data-access/use-session'
import { ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { ShellUiMessage } from '@/features/shell/ui/shell-ui-message'
import { formatError } from '@/features/wallet/util/format-error'

// Every alert for the tokens you watch, newest first, including ones whose push failed.
export function AlertsFeatureEntry() {
  const session = useSession()
  const alerts = useAlerts()
  const items = alerts.data?.pages.flatMap((p) => p.alerts) ?? []

  if (!session) {
    return (
      <View className="flex-1 bg-white dark:bg-black">
        <ShellUiMessage icon="lock-closed-outline" title="Sign in to see alerts">
          Connect your wallet on the Watch tab first.
        </ShellUiMessage>
      </View>
    )
  }

  return (
    <FlatList
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="px-4 pb-6"
      contentContainerStyle={{ flexGrow: 1 }}
      data={items}
      keyExtractor={(a) => a.id}
      ListEmptyComponent={
        alerts.isPending ? (
          <View className="items-center py-10">
            <Spinner />
          </View>
        ) : alerts.error ? (
          <ShellUiMessage
            action={() => void alerts.refetch()}
            actionLabel="Try again"
            icon="cloud-offline-outline"
            title="Couldn’t load alerts"
          >
            {formatError(alerts.error)}
          </ShellUiMessage>
        ) : (
          <ShellUiMessage icon="notifications-outline" title="No alerts yet">
            You’ll get a push the moment a developer sells or liquidity is pulled on a token you watch. To see one now,
            run a replay of a real rug in Settings → Demo.
          </ShellUiMessage>
        )
      }
      ListFooterComponent={
        items.length ? (
          <View className="gap-2 pt-4">
            {alerts.isFetchingNextPage ? <Spinner /> : null}
            <ShellUiOurLabel />
            <Text className="text-xs text-neutral-500 dark:text-neutral-400">
              Each alert links its transaction and its data source.
            </Text>
          </View>
        ) : undefined
      }
      onEndReached={() => {
        if (alerts.hasNextPage && !alerts.isFetchingNextPage) void alerts.fetchNextPage()
      }}
      refreshControl={
        <RefreshControl
          onRefresh={() => void alerts.refetch()}
          refreshing={alerts.isRefetching && !alerts.isFetchingNextPage}
        />
      }
      renderItem={({ item }) => <AlertsUiRow alert={item} />}
    />
  )
}
