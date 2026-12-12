import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'

import type { Scenario } from '@/features/api/data-access/api-types'
import { useReplayRun, useScenarios, useStartReplay } from '@/features/demo/data-access/use-demo'
import { usePush } from '@/features/push/data-access/use-push-registration'
import { useSession } from '@/features/session/data-access/use-session'
import { ShellUiAttribution } from '@/features/shell/ui/shell-ui-attribution'
import { fmtDateTime } from '@/features/shell/util/format'
import { Button } from '@/features/ui/button'
import { haptic } from '@/features/ui/haptics'
import { Enter, ProgressBar, PulseDot, Skeleton } from '@/features/ui/motion'
import { EmptyState, Screen } from '@/features/ui/screen'
import { Card, Notice, Pill } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { friendlyError } from '@/features/wallet/util/format-error'

// F4: replay a real past rug through the same detector at 30× speed. Pushes are real
// and every alert is labelled "Replay" (rule 5).
export function DemoFeatureEntry() {
  const session = useSession()
  const scenarios = useScenarios()

  return (
    <Screen topInset={false}>
      <Enter>
        <Txt tone="soft">
          A replay feeds a real token’s historical trades and liquidity events from CoinGecko through the same detector
          that watches live tokens, sped up 30×. The alerts are real, and each one says Replay.
        </Txt>
      </Enter>
      {!session ? (
        <EmptyState icon="lock-closed-outline" title="Sign in first">
          Replays send alerts to your signed-in phone. Connect your wallet on the Watch tab.
        </EmptyState>
      ) : scenarios.isPending ? (
        <Skeleton height={220} style={{ borderRadius: 20 }} />
      ) : scenarios.error ? (
        <EmptyState
          action={() => void scenarios.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load replays"
          tone="danger"
        >
          {friendlyError(scenarios.error)}
        </EmptyState>
      ) : (
        scenarios.data.scenarios.map((s, i) => (
          <Enter index={i + 1} key={s.id}>
            <ScenarioCard scenario={s} />
          </Enter>
        ))
      )}
      <ShellUiAttribution label="Historical on-chain data provided by GeckoTerminal" />
    </Screen>
  )
}

function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const p = usePalette()
  const router = useRouter()
  const push = usePush()
  const start = useStartReplay()
  const [runId, setRunId] = useState<string | null>(null)
  const run = useReplayRun(runId)
  const status = run.data?.status
  const busy = start.isPending || status === 'loading' || status === 'running'
  const incidents = run.data?.incidents.length ?? 0
  const progress = run.data?.events ? run.data.processed / run.data.events : status === 'done' ? 1 : 0

  // One buzz when the run ends: success if an alert fired, error if it failed.
  const lastStatus = useRef(status)
  useEffect(() => {
    if (lastStatus.current !== status) {
      if (status === 'done') (incidents ? haptic.success : haptic.tap)()
      if (status === 'failed') haptic.error()
      lastStatus.current = status
    }
  }, [incidents, status])

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
        <View
          style={{
            alignItems: 'center',
            backgroundColor: p.brandSoft,
            borderRadius: radius.md,
            height: 44,
            justifyContent: 'center',
            width: 44,
          }}
        >
          <Ionicons color={p.brand} name="flame" size={22} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="headline">{scenario.title}</Txt>
          <Txt tone="faint" variant="caption">
            {fmtDateTime(scenario.from, { utc: true })} to {fmtDateTime(scenario.to, { utc: true })} UTC
          </Txt>
        </View>
      </View>
      <Txt tone="soft">{scenario.summary}</Txt>

      {run.data ? (
        <Animated.View
          entering={FadeIn}
          style={{ backgroundColor: p.surfaceAlt, borderRadius: radius.md, gap: 10, padding: 14 }}
        >
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            {busy ? <PulseDot color={p.brand} size={7} /> : null}
            <Pill
              label={
                status === 'loading'
                  ? 'Loading history'
                  : status === 'running'
                    ? 'Replaying'
                    : status === 'done'
                      ? 'Finished'
                      : 'Failed'
              }
              tone={status === 'failed' ? 'danger' : status === 'done' ? 'safe' : 'info'}
            />
            {run.data.events ? (
              <Txt numeric tone="muted" variant="caption">
                {run.data.processed} of {run.data.events} events
              </Txt>
            ) : null}
          </View>
          <ProgressBar color={status === 'failed' ? p.brand : status === 'done' ? p.safe : p.ink} value={progress} />
          {incidents ? (
            <Animated.View
              entering={FadeInDown.springify()}
              style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}
            >
              <Ionicons color={p.brand} name="notifications" size={16} />
              <Txt variant="label">
                {incidents} {incidents > 1 ? 'alerts' : 'alert'} fired · check your notifications
              </Txt>
            </Animated.View>
          ) : busy ? (
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
              <Ionicons color={p.muted} name="lock-closed" size={15} />
              <Txt tone="muted" variant="caption">
                Lock your phone now: the alert arrives within a few seconds.
              </Txt>
            </View>
          ) : status === 'done' ? (
            <Txt tone="muted" variant="caption">
              No alerts fired.
            </Txt>
          ) : null}
          {run.data.error ? (
            <Txt tone="brand" variant="caption">
              {run.data.error}
            </Txt>
          ) : null}
        </Animated.View>
      ) : null}

      {push.status !== 'ready' && push.status !== 'pending' ? (
        <Notice title="Notifications aren’t set up">Alerts will show in the Alerts tab only.</Notice>
      ) : null}
      {start.error ? (
        <Notice title="Couldn’t start the replay" tone="danger">
          {friendlyError(start.error)}
        </Notice>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button
            icon={busy ? undefined : 'play'}
            label={busy ? 'Replaying…' : runId ? 'Replay again' : 'Start replay'}
            loading={busy}
            onPress={() =>
              start.mutate(scenario.id, { onError: () => haptic.error(), onSuccess: (r) => setRunId(r.runId) })
            }
          />
        </View>
        {incidents ? (
          <Animated.View entering={FadeIn}>
            <Button
              label="Open token"
              onPress={() => router.push({ params: { mint: scenario.mint }, pathname: '/token/[mint]' })}
              variant="secondary"
              wide={false}
            />
          </Animated.View>
        ) : null}
      </View>
    </Card>
  )
}
