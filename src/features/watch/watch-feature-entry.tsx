import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated'

import { useAlerts } from '@/features/alerts/data-access/use-alerts'
import { usePush } from '@/features/push/data-access/use-push-registration'
import { useImportWallet, useSession } from '@/features/session/data-access/use-session'
import { SessionFeatureSignIn } from '@/features/session/session-feature-sign-in'
import { SessionUiAccountLine } from '@/features/session/ui/session-ui-account-card'
import { ShellUiAttribution, ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { alertHeadline, fmtUsd, timeAgo } from '@/features/shell/util/format'
import { useNow } from '@/features/shell/util/use-now'
import { IconButton } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter, listLayout, PulseDot, Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { EmptyState, Screen } from '@/features/ui/screen'
import { Card, Notice, SectionTitle } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { usePalette } from '@/features/ui/tokens'
import { useWatchList } from '@/features/watch/data-access/use-watch'
import { WatchUiAddToken } from '@/features/watch/ui/watch-ui-add-token'
import { WatchUiTokenRow } from '@/features/watch/ui/watch-ui-token-row'
import { friendlyError } from '@/features/wallet/util/format-error'

export function WatchFeatureEntry() {
  const session = useSession()
  return session ? <WatchList address={session.address} /> : <SessionFeatureSignIn />
}

// The status card: is the alarm armed, how much is under watch, and the latest alert.
// While the list loads, both figures show a dash rather than a false "0" or "nothing held".
function StatusCard({ count, total, held }: { count: number | null; held: number; total: number }) {
  const now = useNow()
  const p = usePalette()
  const router = useRouter()
  const push = usePush()
  const alerts = useAlerts()
  const latest = alerts.data?.pages[0]?.alerts[0]
  const armed = push.status === 'ready'
  const pending = push.status === 'pending'

  return (
    <Card style={{ gap: 16 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
        <PulseDot color={armed ? p.safe : pending ? p.muted : p.warn} />
        <Txt style={{ color: armed ? p.safe : pending ? p.muted : p.warn }} variant="label">
          {armed ? 'Alerts on' : pending ? 'Setting up alerts…' : 'Notifications off'}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt numeric variant="figure">
            {count ?? '—'}
          </Txt>
          <Txt tone="muted" variant="caption">
            {count === 1 ? 'token watched' : 'tokens watched'}
          </Txt>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt numeric variant="figure">
            {held ? fmtUsd(total) : '—'}
          </Txt>
          <Txt tone="muted" variant="caption">
            {held || count === null ? 'held in this wallet' : 'nothing held yet'}
          </Txt>
        </View>
      </View>
      {latest ? (
        <PressableScale
          accessibilityLabel={`Latest alert: ${alertHeadline(latest.title)}`}
          accessibilityRole="button"
          onPress={() => router.push({ params: { incident: latest.id, mint: latest.mint }, pathname: '/token/[mint]' })}
          scaleTo={0.98}
          style={{
            alignItems: 'center',
            backgroundColor: latest.severity === 'critical' ? p.brandSoft : p.warnSoft,
            borderRadius: 14,
            flexDirection: 'row',
            gap: 10,
            padding: 12,
          }}
        >
          <Ionicons color={latest.severity === 'critical' ? p.brand : p.warn} name="warning" size={18} />
          <View style={{ flex: 1 }}>
            <Txt numberOfLines={1} variant="label">
              {alertHeadline(latest.title)}
            </Txt>
            <Txt tone="muted" variant="caption">
              {`Latest alert · ${latest.replay ? 'Replay · ' : ''}${timeAgo(latest.at, now)}`}
            </Txt>
          </View>
          <Ionicons color={p.faint} name="chevron-forward" size={16} />
        </PressableScale>
      ) : null}
    </Card>
  )
}

function PushNotice() {
  const push = usePush()
  if (push.status !== 'denied' && push.status !== 'error') return null
  return (
    <Notice title={push.status === 'denied' ? 'Notifications are off' : 'Notifications aren’t set up'}>
      {push.status === 'denied'
        ? 'Alerts will only show inside the app. Turn on notifications for Exit Alarm in Android settings.'
        : 'Alerts show inside the app for now. Exit Alarm keeps trying, so this usually clears on its own.'}
    </Notice>
  )
}

function WatchList({ address }: { address: string }) {
  const watch = useWatchList()
  const importWallet = useImportWallet()
  const [showAdd, setShowAdd] = useState(false)
  const tokens = watch.data?.tokens ?? []
  const held = tokens.filter((t) => t.valueUsd !== null)
  const total = held.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0)
  const addOpen = showAdd || (watch.isSuccess && tokens.length === 0)

  return (
    <Screen
      onRefresh={() => void watch.refetch()}
      refreshing={watch.isRefetching}
      subtitle={<SessionUiAccountLine address={address} />}
      title="Watch"
    >
      <Enter index={1}>
        <StatusCard count={watch.isSuccess ? tokens.length : null} held={held.length} total={total} />
      </Enter>
      <PushNotice />

      <Enter index={2}>
        <SectionTitle
          right={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <IconButton
                accessibilityLabel="Re-import tokens from your wallet"
                icon={importWallet.isPending ? 'hourglass-outline' : 'refresh'}
                onPress={() =>
                  importWallet.mutate(undefined, { onError: () => haptic.error(), onSuccess: () => haptic.success() })
                }
              />
              <IconButton
                accessibilityLabel={showAdd ? 'Close add token' : 'Add a token'}
                icon={showAdd ? 'close' : 'add'}
                onPress={() => setShowAdd((v) => !v)}
                tone={showAdd ? 'active' : 'default'}
              />
            </View>
          }
        >
          Your tokens
        </SectionTitle>
      </Enter>

      {importWallet.error ? (
        <Notice title="Couldn’t re-import" tone="danger">
          {friendlyError(importWallet.error)}
        </Notice>
      ) : null}

      {addOpen ? (
        <Animated.View
          entering={FadeInDown.springify().damping(18)}
          exiting={FadeOut.duration(150)}
          layout={listLayout}
        >
          <WatchUiAddToken onAdded={() => setShowAdd(false)} />
        </Animated.View>
      ) : null}

      {watch.isPending ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton height={76} key={i} style={{ borderRadius: 20 }} />
          ))}
        </View>
      ) : watch.error ? (
        <EmptyState
          action={() => void watch.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load your watch list"
          tone="danger"
        >
          {friendlyError(watch.error)}
        </EmptyState>
      ) : tokens.length === 0 ? (
        <EmptyState icon="search-outline" title="Nothing to watch yet">
          We didn’t find small tokens with a trading pool in this wallet. Paste a token’s address above, or replay a
          real rug from Settings.
        </EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          {tokens.map((t, i) => (
            <Animated.View
              entering={FadeInDown.delay(Math.min(i, 8) * 45 + 120)
                .springify()
                .damping(18)}
              exiting={FadeOut.duration(150)}
              key={t.mint}
              layout={listLayout}
            >
              <WatchUiTokenRow token={t} />
            </Animated.View>
          ))}
        </View>
      )}

      {tokens.length ? (
        <View style={{ gap: 4, paddingTop: 4 }}>
          <ShellUiAttribution />
          <ShellUiOurLabel />
        </View>
      ) : null}
    </Screen>
  )
}
