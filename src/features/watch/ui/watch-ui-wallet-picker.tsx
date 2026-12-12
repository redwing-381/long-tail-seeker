import { useState } from 'react'
import { View } from 'react-native'

import { fmtUsd } from '@/features/shell/util/format'
import { haptic } from '@/features/ui/haptics'
import { Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { useAddToken, useWalletTokens } from '@/features/watch/data-access/use-watch'
import { WatchUiTokenPickRow } from '@/features/watch/ui/watch-ui-token-pick-row'
import { friendlyError } from '@/features/wallet/util/format-error'

const FIRST = 6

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
          {friendlyError(wallet.error, 'Couldn’t read your wallet’s tokens. Search or pick a popular one instead.')}
        </Txt>
      ) : tokens.length === 0 ? (
        <Txt tone="muted" variant="caption">
          This wallet holds no tokens besides SOL and stablecoins.
        </Txt>
      ) : (
        <View>
          {shown.map((t) => (
            <WatchUiTokenPickRow
              adding={adding === t.mint}
              caption={t.valueUsd === null ? 'No price' : `You hold ${fmtUsd(t.valueUsd)}`}
              key={t.mint}
              onAdd={() => watch(t.mint)}
              token={t}
            />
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
