import Ionicons from '@expo/vector-icons/Ionicons'
import { useState } from 'react'
import { ActivityIndicator, View } from 'react-native'

import type { WalletToken } from '@/features/api/data-access/api-types'
import { fmtUsd } from '@/features/shell/util/format'
import { haptic } from '@/features/ui/haptics'
import { Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { useAddToken, useWalletTokens } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'
import { friendlyError } from '@/features/wallet/util/format-error'

const FIRST = 6

function Row({ adding, onAdd, token }: { adding: boolean; onAdd: () => void; token: WalletToken }) {
  const p = usePalette()
  const label = token.symbol || token.name || `${token.mint.slice(0, 4)}…`
  return (
    <PressableScale
      accessibilityHint={token.watched ? undefined : 'Watches this token for developer sells and liquidity pulls'}
      accessibilityLabel={`${label}, ${fmtUsd(token.valueUsd)}, ${token.watched ? 'watching' : 'watch'}`}
      accessibilityRole="button"
      accessibilityState={{ busy: adding }}
      disabled={token.watched || adding}
      feedback="tap"
      onPress={onAdd}
      scaleTo={0.98}
      style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 52, paddingVertical: 6 }}
    >
      <WatchUiTokenAvatar imageUrl={token.imageUrl} size={36} symbol={label} />
      <View style={{ flex: 1, gap: 1 }}>
        <Txt numberOfLines={1} variant="bodyStrong">
          {label}
        </Txt>
        <Txt numberOfLines={1} numeric tone="muted" variant="caption">
          {token.valueUsd === null ? 'No price' : fmtUsd(token.valueUsd)}
          {token.name && token.name !== label ? ` · ${token.name}` : ''}
        </Txt>
      </View>
      {token.watched ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4 }}>
          <Ionicons color={p.safe} name="checkmark-circle" size={18} />
          <Txt tone="muted" variant="label">
            Watching
          </Txt>
        </View>
      ) : (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: p.surfaceAlt,
            borderRadius: radius.pill,
            flexDirection: 'row',
            gap: 4,
            minHeight: 34,
            paddingHorizontal: 12,
          }}
        >
          {adding ? <ActivityIndicator color={p.ink} size="small" /> : <Ionicons color={p.ink} name="add" size={16} />}
          <Txt variant="label">Watch</Txt>
        </View>
      )}
    </PressableScale>
  )
}

// The tokens in the signed-in wallet, so watching one is a tap instead of pasting an address.
export function WatchUiWalletPicker({ onAdded }: { onAdded?: () => void }) {
  const p = usePalette()
  const wallet = useWalletTokens()
  const add = useAddToken()
  const [adding, setAdding] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const tokens = wallet.data?.tokens ?? []
  const shown = showAll ? tokens : tokens.slice(0, FIRST)

  function watch(mint: string) {
    setAdding(mint)
    add.mutate(mint, {
      onError: () => haptic.error(),
      onSettled: () => setAdding(null),
      onSuccess: () => {
        haptic.success()
        onAdded?.()
      },
    })
  }

  return (
    <View style={{ gap: 4 }}>
      <Txt tone="muted" variant="overline">
        In your wallet
      </Txt>
      {wallet.isPending ? (
        <View style={{ gap: 8, paddingTop: 4 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton height={44} key={i} style={{ borderRadius: radius.md }} />
          ))}
        </View>
      ) : wallet.error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(wallet.error, 'Couldn’t read your wallet’s tokens. Paste an address below instead.')}
        </Txt>
      ) : tokens.length === 0 ? (
        <Txt tone="muted" variant="caption">
          This wallet holds no tokens besides SOL and stablecoins. Paste an address below to watch one.
        </Txt>
      ) : (
        <View>
          {shown.map((t) => (
            <Row adding={adding === t.mint} key={t.mint} onAdd={() => watch(t.mint)} token={t} />
          ))}
          {tokens.length > FIRST ? (
            <PressableScale
              accessibilityRole="button"
              feedback="tap"
              onPress={() => setShowAll((v) => !v)}
              scaleTo={0.97}
              style={{ alignItems: 'center', minHeight: 44, justifyContent: 'center' }}
            >
              <Txt style={{ color: p.ink }} variant="label">
                {showAll ? 'Show fewer' : `Show all ${tokens.length}`}
              </Txt>
            </PressableScale>
          ) : null}
        </View>
      )}
      {add.error ? (
        <Txt tone="brand" variant="caption">
          {friendlyError(add.error)}
        </Txt>
      ) : null}
    </View>
  )
}
