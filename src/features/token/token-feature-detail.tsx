import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import { fmtUsd } from '@/features/shell/util/format'
import { TokenUiIncident } from '@/features/token/ui/token-ui-incident'
import { TokenUiCoverageCard, TokenUiRiskCard, TokenUiRiskMeter } from '@/features/token/ui/token-ui-risk-card'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter, Skeleton } from '@/features/ui/motion'
import { EmptyState, Screen } from '@/features/ui/screen'
import { Card, Pill, SectionTitle } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'
import { useRemoveToken, useToken } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'
import { friendlyError } from '@/features/wallet/util/format-error'

// F3 step 1: the incident timeline for one token, with its risk profile and the exit.
export function TokenFeatureDetail({ incidentId, mint }: { incidentId?: string; mint: string }) {
  const p = usePalette()
  const router = useRouter()
  const token = useToken(mint)
  const remove = useRemoveToken()
  const data = token.data

  if (token.isPending) {
    return (
      <Screen topInset={false}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
          <Skeleton height={60} style={{ borderRadius: 30 }} width={60} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton height={22} width="60%" />
            <Skeleton height={14} width="40%" />
          </View>
        </View>
        <Skeleton height={140} style={{ borderRadius: 20 }} />
        <Skeleton height={200} style={{ borderRadius: 20 }} />
      </Screen>
    )
  }
  if (!data) {
    return (
      <Screen topInset={false}>
        <EmptyState
          action={() => void token.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load this token"
          tone="danger"
        >
          {friendlyError(token.error)}
        </EmptyState>
      </Screen>
    )
  }

  const events = data.events
  return (
    <Screen
      footer={
        <Button
          icon="exit-outline"
          label={`Exit ${data.symbol}`}
          onPress={() => router.push({ params: { mint }, pathname: '/exit/[mint]' })}
          size="lg"
          variant="danger"
        />
      }
      onRefresh={() => void token.refetch()}
      refreshing={token.isRefetching}
      topInset={false}
    >
      <Enter>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
          <WatchUiTokenAvatar imageUrl={data.imageUrl} size={60} symbol={data.symbol} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt numberOfLines={1} variant="title">
              {data.name}
            </Txt>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
              <Txt numeric tone="muted">
                {data.name.trim().toLowerCase() === data.symbol.trim().toLowerCase()
                  ? fmtUsd(data.priceUsd)
                  : `${data.symbol} · ${fmtUsd(data.priceUsd)}`}
              </Txt>
              {data.valueUsd !== null ? <Pill label={`You hold ${fmtUsd(data.valueUsd)}`} tone="neutral" /> : null}
            </View>
          </View>
        </View>
      </Enter>

      <Enter index={1}>
        <SectionTitle
          right={
            events.length ? (
              <Txt tone="faint" variant="caption">
                {events.length} {events.length === 1 ? 'event' : 'events'}
              </Txt>
            ) : undefined
          }
        >
          Incidents
        </SectionTitle>
      </Enter>
      <Enter index={2}>
        {events.length === 0 ? (
          <Card tone="alt" style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
            <Ionicons color={p.safe} name="shield-checkmark" size={22} />
            <Txt style={{ flex: 1 }} tone="soft">
              All quiet. You’ll get an alert the moment the developer sells or liquidity is pulled.
            </Txt>
          </Card>
        ) : (
          <View>
            {events.map((e, i) => (
              <TokenUiIncident
                highlighted={e.id === incidentId}
                incident={e}
                key={e.id}
                last={i === events.length - 1}
              />
            ))}
          </View>
        )}
      </Enter>

      <Enter index={3}>
        <TokenUiRiskMeter token={data} />
      </Enter>
      <Enter index={4}>
        <TokenUiRiskCard token={data} />
      </Enter>
      <Enter index={5}>
        <TokenUiCoverageCard token={data} />
      </Enter>

      <Button
        feedback="none"
        icon="eye-off-outline"
        label={remove.isPending ? 'Removing…' : 'Stop watching this token'}
        loading={remove.isPending}
        onPress={() =>
          remove.mutate(mint, {
            onError: () => haptic.error(),
            onSuccess: () => {
              haptic.success()
              router.back()
            },
          })
        }
        size="sm"
        variant="ghost"
      />
    </Screen>
  )
}
