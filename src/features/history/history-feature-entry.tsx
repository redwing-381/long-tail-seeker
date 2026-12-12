import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import type { ExitRecord } from '@/features/api/data-access/api-types'
import { OUT_DECIMALS, OUT_MINTS, type OutSymbol } from '@/features/exit/data-access/use-exit'
import { useExits } from '@/features/history/data-access/use-history'
import { useSession } from '@/features/session/data-access/use-session'
import { fmtTokenAmount, fmtUsd, solscanTx, timeAgo } from '@/features/shell/util/format'
import { useNow } from '@/features/shell/util/use-now'
import { Skeleton } from '@/features/ui/motion'
import { PressableScale } from '@/features/ui/pressable-scale'
import { EmptyState, Screen } from '@/features/ui/screen'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'
import { friendlyError } from '@/features/wallet/util/format-error'

const OUT_SYMBOL = Object.fromEntries(Object.entries(OUT_MINTS).map(([sym, mint]) => [mint, sym as OutSymbol]))

function shortMint(mint: string) {
  return `${mint.slice(0, 4)}…${mint.slice(-4)}`
}

function SaleRow({ sale }: { sale: ExitRecord }) {
  const now = useNow()
  const p = usePalette()
  const symbol = sale.symbol || shortMint(sale.mint)
  const out = OUT_SYMBOL[sale.outMint]
  const sold = sale.inDecimals === null ? null : fmtTokenAmount(sale.inAmount, sale.inDecimals, 2)
  const got = out ? `${fmtTokenAmount(sale.outAmount, OUT_DECIMALS[out])} ${out}` : fmtUsd(sale.outUsd)
  const when = timeAgo(new Date(sale.at).toISOString(), now)

  return (
    <PressableScale
      accessibilityHint="Opens the transaction on Solscan"
      accessibilityLabel={`Sold ${sold ?? ''} ${symbol} for ${got}, ${when}`}
      accessibilityRole="link"
      feedback="tap"
      onPress={() => void Linking.openURL(solscanTx(sale.signature))}
      scaleTo={0.98}
      style={{
        alignItems: 'center',
        backgroundColor: p.surface,
        borderColor: p.border,
        borderRadius: radius.lg,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 14,
        padding: 14,
      }}
    >
      <WatchUiTokenAvatar imageUrl={sale.imageUrl} symbol={symbol} />
      <View style={{ flex: 1, gap: 3 }}>
        <Txt numberOfLines={1} variant="headline">
          Sold {sold ? `${sold} ` : ''}
          {symbol}
        </Txt>
        <Txt numberOfLines={1} numeric tone="muted" variant="caption">
          for {got}
          {out && sale.outUsd !== null ? ` · ${fmtUsd(sale.outUsd)}` : ''}
        </Txt>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Txt tone="faint" variant="caption">
          {when}
        </Txt>
        <Ionicons color={p.faint} name="open-outline" size={16} />
      </View>
    </PressableScale>
  )
}

// Sales made through Exit Alarm from the signed-in wallet. Each opens on Solscan.
export function HistoryFeatureEntry() {
  const session = useSession()
  const exits = useExits()
  const items = exits.data?.exits ?? []

  if (!session) {
    return (
      <Screen title="History">
        <EmptyState icon="lock-closed-outline" title="Sign in to see your sales">
          Connect your wallet on the Watch tab first.
        </EmptyState>
      </Screen>
    )
  }

  return (
    <Screen onRefresh={() => void exits.refetch()} refreshing={exits.isRefetching} title="History">
      {exits.isPending ? (
        <View style={{ gap: 10 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton height={76} key={i} style={{ borderRadius: 20 }} />
          ))}
        </View>
      ) : exits.error ? (
        <EmptyState
          action={() => void exits.refetch()}
          actionLabel="Try again"
          icon="cloud-offline-outline"
          title="Couldn’t load your sales"
          tone="danger"
        >
          {friendlyError(exits.error)}
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState icon="time-outline" title="No sales yet">
          When you exit a token with Exit Alarm, the sale shows up here with a link to the transaction.
        </EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Txt tone="muted" variant="caption">
            Sales made with Exit Alarm. Tap one to see it on Solscan.
          </Txt>
          {items.map((sale, i) => (
            <Animated.View
              entering={FadeInDown.delay(Math.min(i, 8) * 45)
                .springify()
                .damping(18)}
              key={sale.signature}
            >
              <SaleRow sale={sale} />
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  )
}
