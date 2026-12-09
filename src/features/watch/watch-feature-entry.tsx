import { Alert } from 'heroui-native'
import { Button } from 'heroui-native/button'
import { Spinner } from 'heroui-native/spinner'
import { useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'

import { usePush } from '@/features/push/data-access/use-push-registration'
import { useImportWallet, useSession } from '@/features/session/data-access/use-session'
import { SessionFeatureSignIn } from '@/features/session/session-feature-sign-in'
import { SessionUiAccountCard } from '@/features/session/ui/session-ui-account-card'
import { ShellUiAttribution, ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { ShellUiMessage } from '@/features/shell/ui/shell-ui-message'
import { fmtUsd } from '@/features/shell/util/format'
import { useWatchList } from '@/features/watch/data-access/use-watch'
import { WatchUiAddToken } from '@/features/watch/ui/watch-ui-add-token'
import { WatchUiTokenRow } from '@/features/watch/ui/watch-ui-token-row'
import { formatError } from '@/features/wallet/util/format-error'

export function WatchFeatureEntry() {
  const session = useSession()
  return (
    <ScrollView
      className="flex-1 bg-white dark:bg-black"
      contentContainerClassName="gap-4 px-4 py-3"
      contentContainerStyle={{ flexGrow: 1 }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      refreshControl={session ? <WatchRefresh /> : undefined}
    >
      {session ? <WatchList address={session.address} /> : <SessionFeatureSignIn />}
    </ScrollView>
  )
}

function WatchRefresh(props: object) {
  const watch = useWatchList()
  return <RefreshControl {...props} onRefresh={() => void watch.refetch()} refreshing={watch.isRefetching} />
}

function PushBanner() {
  const push = usePush()
  if (push.status !== 'denied' && push.status !== 'error') return null
  return (
    <Alert status="warning">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>{push.status === 'denied' ? 'Notifications are off' : 'Push alerts aren’t set up'}</Alert.Title>
        <Alert.Description>
          {push.status === 'denied'
            ? 'Alerts will only show inside the app. Turn on notifications for Exit Alarm in Android settings.'
            : 'Alerts will only show inside the app for now. Restart the app to try again.'}
        </Alert.Description>
      </Alert.Content>
    </Alert>
  )
}

function WatchList({ address }: { address: string }) {
  const watch = useWatchList()
  const importWallet = useImportWallet()
  const [showAdd, setShowAdd] = useState(false)
  const tokens = watch.data?.tokens ?? []
  const held = tokens.filter((t) => t.valueUsd !== null)
  const total = held.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0)
  const summary = tokens.length
    ? `${tokens.length} ${tokens.length === 1 ? 'token' : 'tokens'}${held.length ? ` · ${fmtUsd(total)}` : ''}`
    : 'No tokens yet'

  return (
    <View className="gap-4">
      <SessionUiAccountCard address={address} />
      <PushBanner />

      <View className="flex-row items-end justify-between">
        <View>
          <Text className="text-2xl font-bold text-neutral-900 dark:text-white">Watching</Text>
          <Text className="text-sm text-neutral-500 dark:text-neutral-400">{summary}</Text>
        </View>
        <View className="flex-row gap-2">
          <Button onPress={() => setShowAdd((v) => !v)} size="sm" variant="ghost">
            {showAdd ? 'Close' : 'Add'}
          </Button>
          <Button isDisabled={importWallet.isPending} onPress={() => importWallet.mutate()} size="sm" variant="outline">
            {importWallet.isPending ? 'Importing…' : 'Re-import'}
          </Button>
        </View>
      </View>

      {importWallet.error ? (
        <Text className="text-sm text-red-600 dark:text-red-400">{formatError(importWallet.error)}</Text>
      ) : null}
      {showAdd || (watch.isSuccess && tokens.length === 0) ? (
        <WatchUiAddToken onAdded={() => setShowAdd(false)} />
      ) : null}

      {watch.isPending ? (
        <View className="items-center py-10">
          <Spinner />
        </View>
      ) : watch.error ? (
        <ShellUiMessage
          action={() => void watch.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load your watch list"
        >
          {formatError(watch.error)}
        </ShellUiMessage>
      ) : tokens.length === 0 ? (
        <ShellUiMessage icon="search-outline" title="Nothing to watch yet">
          We didn’t find long-tail tokens with a trading pool in this wallet. Add a token by its address above, or try a
          replay of a real rug in Settings → Demo.
        </ShellUiMessage>
      ) : (
        <View className="gap-3">
          {tokens.map((t) => (
            <WatchUiTokenRow key={t.mint} token={t} />
          ))}
        </View>
      )}

      {tokens.length ? (
        <View className="gap-1 pb-4">
          <ShellUiAttribution />
          <ShellUiOurLabel />
        </View>
      ) : null}
    </View>
  )
}
