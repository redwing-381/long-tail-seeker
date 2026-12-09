import Ionicons from '@expo/vector-icons/Ionicons'
import { Card } from 'heroui-native/card'
import { Text, View } from 'react-native'

import type { TokenRisk } from '@/features/api/data-access/api-types'
import { ShellUiAttribution, ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { fmtPct, fmtUsd } from '@/features/shell/util/format'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { WatchUiRiskChip } from '@/features/watch/ui/watch-ui-risk-chip'

function authority(live: boolean | undefined) {
  return live === undefined ? '—' : live ? 'Still live' : 'Revoked'
}

function Fact({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View className="flex-row items-center justify-between py-1.5">
      <Text className="text-sm text-neutral-600 dark:text-neutral-400">{label}</Text>
      <Text
        className={
          warn
            ? 'text-sm font-semibold text-red-600 dark:text-red-400'
            : 'text-sm font-medium text-neutral-900 dark:text-white'
        }
      >
        {value}
      </Text>
    </View>
  )
}

export function TokenUiRiskCard({ token }: { token: TokenRisk }) {
  return (
    <Card className="gap-3 p-4">
      <View className="flex-row items-center justify-between">
        <Card.Title className="text-base font-semibold">Risk profile</Card.Title>
        <WatchUiRiskChip level={token.riskLevel} />
      </View>
      {token.riskReasons.length ? (
        <View className="gap-1.5">
          {token.riskReasons.map((r) => (
            <View className="flex-row gap-2" key={r}>
              <Text className="text-sm text-neutral-500">•</Text>
              <Text className="flex-1 text-sm leading-5 text-neutral-800 dark:text-neutral-200">{r}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <ShellUiOurLabel />
      <View className="border-t border-neutral-200 pt-2 dark:border-neutral-800">
        <Fact
          label="Developer wallet"
          value={token.devAddress ? `${ellipsify(token.devAddress, 4)} · ${fmtPct(token.devHoldingPct)}` : 'Unknown'}
          warn={(token.devHoldingPct ?? 0) >= 20}
        />
        <Fact label="Mint authority" value={authority(token.mintAuthorityLive)} warn={token.mintAuthorityLive} />
        <Fact label="Freeze authority" value={authority(token.freezeAuthorityLive)} warn={token.freezeAuthorityLive} />
        <Fact label="Top 10 holders" value={fmtPct(token.top10Pct)} warn={(token.top10Pct ?? 0) >= 50} />
        <Fact label="Pool liquidity" value={fmtUsd(token.liquidityUsd)} />
      </View>
      <ShellUiAttribution mint={token.mint} />
    </Card>
  )
}

function CoverageRow({ detail, label, on }: { detail: string; label: string; on: boolean }) {
  return (
    <View className="flex-row gap-3 py-1">
      <Ionicons color={on ? '#16A34A' : '#9CA3AF'} name={on ? 'checkmark-circle' : 'remove-circle-outline'} size={20} />
      <View className="flex-1">
        <Text className="text-sm font-medium text-neutral-900 dark:text-white">{label}</Text>
        <Text className="text-xs leading-4 text-neutral-500 dark:text-neutral-400">{detail}</Text>
      </View>
    </View>
  )
}

// Honest coverage: which alerts can actually fire for this token.
export function TokenUiCoverageCard({ token }: { token: TokenRisk }) {
  const { devSell, lpRemove, whaleDump } = token.coverage
  return (
    <Card className="gap-2 p-4">
      <Card.Title className="text-base font-semibold">What we watch</Card.Title>
      <CoverageRow
        detail={
          devSell
            ? 'Every sell from the developer wallet, live.'
            : 'CoinGecko doesn’t know this token’s developer wallet.'
        }
        label="Developer sells"
        on={devSell}
      />
      <CoverageRow
        detail={
          lpRemove
            ? 'Liquidity removals from its main pools.'
            : 'Not available for this DEX yet (CoinGecko tracks PumpSwap and Meteora DAMM v2).'
        }
        label="Liquidity pulls"
        on={lpRemove}
      />
      <CoverageRow
        detail={whaleDump ? 'Top holders selling half their bag within 10 minutes.' : 'No holder data for this token.'}
        label="Big holder dumps"
        on={whaleDump}
      />
    </Card>
  )
}
