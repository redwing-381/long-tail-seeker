import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { Alert } from 'heroui-native'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Chip } from 'heroui-native/chip'
import { Spinner } from 'heroui-native/spinner'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'

import type { Scenario } from '@/features/api/data-access/api-types'
import { useReplayRun, useScenarios, useStartReplay } from '@/features/demo/data-access/use-demo'
import { usePush } from '@/features/push/data-access/use-push-registration'
import { useSession } from '@/features/session/data-access/use-session'
import { ShellUiAttribution } from '@/features/shell/ui/shell-ui-attribution'
import { ShellUiMessage } from '@/features/shell/ui/shell-ui-message'
import { fmtDateTime } from '@/features/shell/util/format'
import { formatError } from '@/features/wallet/util/format-error'

// F4: replay a real past rug through the same detector at 30× speed. Pushes are real
// and every alert is labelled "Replay" (rule 5).
export function DemoFeatureEntry() {
  const session = useSession()
  const scenarios = useScenarios()

  return (
    <ScrollView className="flex-1 bg-white dark:bg-black" contentContainerClassName="gap-4 px-4 py-3">
      <Text className="text-base leading-6 text-neutral-700 dark:text-neutral-300">
        Replays feed a real token’s historical trades and liquidity events from CoinGecko through the same detector that
        watches live tokens, sped up 30×. You’ll get real push alerts, each labelled Replay.
      </Text>
      {!session ? (
        <ShellUiMessage icon="lock-closed-outline" title="Sign in first">
          Replays send alerts to your signed-in device. Connect your wallet on the Watch tab.
        </ShellUiMessage>
      ) : scenarios.isPending ? (
        <Spinner />
      ) : scenarios.error ? (
        <ShellUiMessage
          action={() => void scenarios.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load replays"
        >
          {formatError(scenarios.error)}
        </ShellUiMessage>
      ) : (
        scenarios.data.scenarios.map((s) => <ScenarioCard key={s.id} scenario={s} />)
      )}
      <ShellUiAttribution label="Historical on-chain data provided by GeckoTerminal" />
    </ScrollView>
  )
}

function ScenarioCard({ scenario }: { scenario: Scenario }) {
  const router = useRouter()
  const push = usePush()
  const start = useStartReplay()
  const [runId, setRunId] = useState<string | null>(null)
  const run = useReplayRun(runId)
  const status = run.data?.status
  const busy = start.isPending || status === 'loading' || status === 'running'

  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-center gap-2">
        <Ionicons color="#DC2626" name="flame-outline" size={20} />
        <Card.Title className="flex-1 text-base font-semibold">{scenario.title}</Card.Title>
      </View>
      <Card.Description className="leading-5">{scenario.summary}</Card.Description>
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">
        Window: {fmtDateTime(scenario.from, { utc: true })} to {fmtDateTime(scenario.to, { utc: true })} UTC
      </Text>

      {run.data ? (
        <View className="gap-2 rounded-xl bg-neutral-100 p-3 dark:bg-neutral-900">
          <View className="flex-row items-center gap-2">
            <Chip
              color={status === 'failed' ? 'danger' : status === 'done' ? 'success' : 'accent'}
              size="sm"
              variant="soft"
            >
              {status === 'loading'
                ? 'Loading history'
                : status === 'running'
                  ? 'Replaying'
                  : status === 'done'
                    ? 'Finished'
                    : 'Failed'}
            </Chip>
            {status === 'running' ? (
              <Text className="text-sm text-neutral-600 dark:text-neutral-400">
                {run.data.processed} of {run.data.events} events
              </Text>
            ) : null}
          </View>
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">
            {run.data.incidents.length
              ? `${run.data.incidents.length} alert${run.data.incidents.length > 1 ? 's' : ''} fired`
              : status === 'done'
                ? 'No alerts fired'
                : 'Lock your phone now: the push arrives within a few seconds.'}
          </Text>
          {run.data.error ? <Text className="text-sm text-red-600 dark:text-red-400">{run.data.error}</Text> : null}
        </View>
      ) : null}

      {push.status !== 'ready' && push.status !== 'pending' ? (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Description>
              Push isn’t available on this device, so alerts will show in the Alerts tab only.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      ) : null}
      {start.error ? <Text className="text-sm text-red-600 dark:text-red-400">{formatError(start.error)}</Text> : null}

      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          isDisabled={busy}
          onPress={() => start.mutate(scenario.id, { onSuccess: (r) => setRunId(r.runId) })}
          variant="primary"
        >
          {busy ? 'Replaying…' : runId ? 'Replay again' : 'Replay'}
        </Button>
        {run.data?.incidents.length ? (
          <Button
            onPress={() => router.push({ params: { mint: scenario.mint }, pathname: '/token/[mint]' })}
            variant="outline"
          >
            Open token
          </Button>
        ) : null}
      </View>
    </Card>
  )
}
