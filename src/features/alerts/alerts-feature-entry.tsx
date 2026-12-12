import { ActivityIndicator, RefreshControl, SectionList, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { Alert } from '@/features/api/data-access/api-types'
import { useAlerts } from '@/features/alerts/data-access/use-alerts'
import { AlertsUiRow } from '@/features/alerts/ui/alerts-ui-row'
import { useSession } from '@/features/session/data-access/use-session'
import { ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { haptic } from '@/features/ui/haptics'
import { Enter, Skeleton } from '@/features/ui/motion'
import { EmptyState, Screen, StatusScrim } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'
import { friendlyError } from '@/features/wallet/util/format-error'

function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso)
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(now) - start(d)) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

function groupByDay(items: Alert[]) {
  const sections: { data: Alert[]; title: string }[] = []
  for (const a of items) {
    const title = dayLabel(a.at)
    const last = sections[sections.length - 1]
    if (last?.title === title) last.data.push(a)
    else sections.push({ data: [a], title })
  }
  return sections
}

// Every alert for the tokens you watch, newest first, including ones whose push failed.
export function AlertsFeatureEntry() {
  const p = usePalette()
  const insets = useSafeAreaInsets()
  const session = useSession()
  const alerts = useAlerts()
  const items = alerts.data?.pages.flatMap((x) => x.alerts) ?? []
  const critical = items.filter((a) => a.severity === 'critical').length

  if (!session) {
    return (
      <Screen title="Alerts">
        <EmptyState icon="lock-closed-outline" title="Sign in to see alerts">
          Connect your wallet on the Watch tab first.
        </EmptyState>
      </Screen>
    )
  }

  return (
    <View style={{ backgroundColor: p.bg, flex: 1 }}>
      <SectionList
        contentContainerStyle={{
          flexGrow: 1,
          gap: 10,
          paddingBottom: 32,
          paddingHorizontal: 20,
          paddingTop: insets.top + 12,
        }}
        keyExtractor={(a) => a.id}
        ListEmptyComponent={
          alerts.isPending ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <Skeleton height={96} key={i} style={{ borderRadius: 20 }} />
              ))}
            </View>
          ) : alerts.error ? (
            <EmptyState
              action={() => void alerts.refetch()}
              actionLabel="Try again"
              icon="cloud-offline-outline"
              title="Couldn’t load alerts"
              tone="danger"
            >
              {friendlyError(alerts.error)}
            </EmptyState>
          ) : (
            <EmptyState icon="notifications-outline" title="No alerts yet">
              You’ll get an alert the moment a developer sells or liquidity is pulled on a token you watch. To see one
              now, replay a real rug from Settings.
            </EmptyState>
          )
        }
        ListFooterComponent={
          items.length ? (
            <View style={{ gap: 6, paddingTop: 8 }}>
              {alerts.isFetchingNextPage ? <ActivityIndicator color={p.muted} /> : null}
              <ShellUiOurLabel />
              <Txt tone="faint" variant="caption">
                Each alert links its transaction and its data source.
              </Txt>
            </View>
          ) : undefined
        }
        ListHeaderComponent={
          <Enter style={{ gap: 2, paddingBottom: 6 }}>
            <Txt variant="display">Alerts</Txt>
            <Txt tone="muted">
              {items.length
                ? `${items.length} ${items.length === 1 ? 'alert' : 'alerts'}${critical ? ` · ${critical} critical` : ''}`
                : 'Developer sells and liquidity pulls'}
            </Txt>
          </Enter>
        }
        onEndReached={() => {
          if (alerts.hasNextPage && !alerts.isFetchingNextPage) void alerts.fetchNextPage()
        }}
        refreshControl={
          <RefreshControl
            colors={[p.brand]}
            onRefresh={() => {
              haptic.tick()
              void alerts.refetch()
            }}
            progressBackgroundColor={p.surface}
            refreshing={alerts.isRefetching && !alerts.isFetchingNextPage}
            tintColor={p.brand}
          />
        }
        renderItem={({ index, item }) => (
          <Animated.View
            entering={FadeInDown.delay(Math.min(index, 6) * 45 + 80)
              .springify()
              .damping(18)}
          >
            <AlertsUiRow alert={item} />
          </Animated.View>
        )}
        renderSectionHeader={({ section }) => (
          <Txt style={{ paddingTop: 8 }} tone="muted" variant="overline">
            {section.title}
          </Txt>
        )}
        sections={groupByDay(items)}
        stickySectionHeadersEnabled={false}
        style={{ backgroundColor: p.bg, flex: 1 }}
      />
      <StatusScrim />
    </View>
  )
}
