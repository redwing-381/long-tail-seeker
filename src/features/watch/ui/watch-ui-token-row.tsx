import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { View } from 'react-native'

import type { TokenRisk } from '@/features/api/data-access/api-types'
import { fmtUsd } from '@/features/shell/util/format'
import { PressableScale } from '@/features/ui/pressable-scale'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { WatchUiRiskChip } from '@/features/watch/ui/watch-ui-risk-chip'
import { WatchUiTokenAvatar } from '@/features/watch/ui/watch-ui-token-avatar'

// Three small marks for the alerts that can fire for this token: developer sells,
// liquidity pulls and big-holder dumps. Lit when live, dim when not available.
export function WatchUiCoverage({ token }: { token: TokenRisk }) {
  const p = usePalette()
  const items = [
    { icon: 'person' as const, on: token.coverage.devSell },
    { icon: 'water' as const, on: token.coverage.lpRemove },
    { icon: 'people' as const, on: token.coverage.whaleDump },
  ]
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {items.map((it) => (
        <View
          key={it.icon}
          style={{
            alignItems: 'center',
            backgroundColor: it.on ? p.safeSoft : p.surfaceAlt,
            borderRadius: 7,
            height: 22,
            justifyContent: 'center',
            width: 22,
          }}
        >
          <Ionicons color={it.on ? p.safe : p.faint} name={it.icon} size={12} />
        </View>
      ))}
    </View>
  )
}

export function WatchUiTokenRow({ token }: { token: TokenRisk }) {
  const router = useRouter()
  const p = usePalette()
  const live = [token.coverage.devSell, token.coverage.lpRemove, token.coverage.whaleDump].filter(Boolean).length

  return (
    <PressableScale
      accessibilityHint="Opens the token’s incidents and risk profile"
      accessibilityLabel={`${token.symbol}, ${token.riskLevel} risk, ${live} of 3 alerts live`}
      accessibilityRole="button"
      feedback="tap"
      onPress={() => router.push({ params: { mint: token.mint }, pathname: '/token/[mint]' })}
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
      <WatchUiTokenAvatar imageUrl={token.imageUrl} symbol={token.symbol} />
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Txt numberOfLines={1} style={{ flexShrink: 1 }} variant="headline">
            {token.symbol}
          </Txt>
          <WatchUiRiskChip level={token.riskLevel} />
        </View>
        <WatchUiCoverage token={token} />
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Txt numeric variant="bodyStrong">
          {token.valueUsd === null ? '—' : fmtUsd(token.valueUsd)}
        </Txt>
        <Txt tone="faint" variant="caption">
          {token.valueUsd === null ? 'Not held' : fmtUsd(token.priceUsd)}
        </Txt>
      </View>
    </PressableScale>
  )
}
