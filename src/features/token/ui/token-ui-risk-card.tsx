import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'

import type { RiskLevel, TokenRisk } from '@/features/api/data-access/api-types'
import { ShellUiAttribution, ShellUiOurLabel } from '@/features/shell/ui/shell-ui-attribution'
import { fmtPct, fmtUsd } from '@/features/shell/util/format'
import { Card } from '@/features/ui/surface'
import { Txt } from '@/features/ui/text'
import { radius, usePalette } from '@/features/ui/tokens'
import { ellipsify } from '@/features/wallet/util/ellipsify'

const LEVEL: Record<RiskLevel, { n: number; label: string; line: string }> = {
  high: { line: 'Several red flags. Keep an eye on it.', label: 'High risk', n: 3 },
  low: { line: 'No major red flags right now.', label: 'Low risk', n: 1 },
  medium: { line: 'Some things to watch.', label: 'Medium risk', n: 2 },
}

function Segment({ active, color, index }: { active: boolean; color: string; index: number }) {
  const p = usePalette()
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withDelay(200 + index * 120, withTiming(active ? 1 : 0, { duration: 380, easing: Easing.out(Easing.cubic) })))
  }, [active, index, t])
  const fill = useAnimatedStyle(() => ({ width: `${t.get() * 100}%` }))
  return (
    <View style={{ backgroundColor: p.surfaceAlt, borderRadius: radius.pill, flex: 1, height: 8, overflow: 'hidden' }}>
      <Animated.View style={[{ backgroundColor: color, borderRadius: radius.pill, height: 8 }, fill]} />
    </View>
  )
}

export function TokenUiRiskMeter({ token }: { token: TokenRisk }) {
  const p = usePalette()
  const level = LEVEL[token.riskLevel]
  const color = token.riskLevel === 'high' ? p.brand : token.riskLevel === 'medium' ? p.warn : p.safe
  return (
    <Card>
      <View style={{ alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ gap: 2 }}>
          <Txt tone="muted" variant="overline">
            Risk level
          </Txt>
          <Txt style={{ color }} variant="title">
            {level.label}
          </Txt>
        </View>
        <Txt tone="muted" variant="caption">
          {level.line}
        </Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[0, 1, 2].map((i) => (
          <Segment active={i < level.n} color={color} index={i} key={i} />
        ))}
      </View>
      {token.riskReasons.length ? (
        <View style={{ gap: 10, paddingTop: 4 }}>
          {token.riskReasons.map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
              <Ionicons color={color} name="alert-circle" size={17} style={{ marginTop: 2 }} />
              <Txt style={{ flex: 1 }} tone="soft">
                {r}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
      <ShellUiOurLabel />
    </Card>
  )
}

function Tile({ label, value, warn, wide }: { label: string; value: string; warn?: boolean; wide?: boolean }) {
  const p = usePalette()
  return (
    <View
      style={{
        backgroundColor: warn ? p.brandSoft : p.surfaceAlt,
        borderRadius: radius.md,
        flexBasis: wide ? '100%' : '47%',
        flexGrow: 1,
        gap: 4,
        padding: 14,
      }}
    >
      <Txt tone="muted" variant="caption">
        {label}
      </Txt>
      <Txt numeric style={warn ? { color: p.brandInk } : undefined} variant="headline">
        {value}
      </Txt>
    </View>
  )
}

// Mint and freeze authority, asked as plain questions: can the developer still do this?
function authority(live: boolean | undefined) {
  return live === undefined ? '—' : live ? 'Yes' : 'No'
}

// The facts behind the risk level, straight from CoinGecko token info.
export function TokenUiRiskCard({ token }: { token: TokenRisk }) {
  return (
    <Card>
      <Txt variant="headline">The facts</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Tile
          label="Developer holds"
          value={token.devAddress ? fmtPct(token.devHoldingPct) : 'Unknown'}
          warn={(token.devHoldingPct ?? 0) >= 20}
        />
        <Tile label="Top 10 holders own" value={fmtPct(token.top10Pct)} warn={(token.top10Pct ?? 0) >= 50} />
        <Tile label="Can mint more tokens" value={authority(token.mintAuthorityLive)} warn={token.mintAuthorityLive} />
        <Tile
          label="Can freeze your tokens"
          value={authority(token.freezeAuthorityLive)}
          warn={token.freezeAuthorityLive}
        />
        <Tile
          label="Pool liquidity"
          value={fmtUsd(token.liquidityUsd)}
          warn={token.liquidityUsd !== null && token.liquidityUsd < 1000}
        />
        <Tile label="Developer wallet" value={token.devAddress ? ellipsify(token.devAddress, 4) : 'Unknown'} />
      </View>
      <ShellUiAttribution mint={token.mint} />
    </Card>
  )
}

function CoverageRow({ detail, label, on }: { detail: string; label: string; on: boolean }) {
  const p = usePalette()
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View
        style={{
          alignItems: 'center',
          backgroundColor: on ? p.safeSoft : p.surfaceAlt,
          borderRadius: 14,
          height: 28,
          justifyContent: 'center',
          width: 28,
        }}
      >
        <Ionicons color={on ? p.safe : p.faint} name={on ? 'checkmark' : 'remove'} size={16} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Txt variant="bodyStrong">{label}</Txt>
        <Txt tone="muted" variant="caption">
          {detail}
        </Txt>
      </View>
    </View>
  )
}

// Honest coverage: which alerts can actually fire for this token.
export function TokenUiCoverageCard({ token }: { token: TokenRisk }) {
  const { devSell, lpRemove, whaleDump } = token.coverage
  return (
    <Card>
      <Txt variant="headline">What we watch</Txt>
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
            ? 'Liquidity pulled from its main pools.'
            : 'Not available on this exchange yet (CoinGecko tracks PumpSwap and Meteora DAMM v2).'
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
