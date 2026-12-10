// Builds a TokenRisk card from CoinGecko data. Pure, so it is unit tested.
// Risk levels and reasons are Exit Alarm's own judgement (PRD §9 static warnings).
import { DEXES_WITH_LIQUIDITY_EVENTS, config, rules } from './config.ts'
import type { Holding, TokenData, TokenInfo } from './cg-data.ts'
import type { RiskLevel, TokenRisk } from './types.ts'

export const CG_SOURCE = 'On-chain data provided by GeckoTerminal (CoinGecko API)'

export function buildTokenRisk(token: TokenData, info: TokenInfo, holding?: Holding): TokenRisk {
  const reasons: string[] = []
  let score = 0
  const sw = rules.staticWarnings

  if (info.mintAuthorityLive) {
    reasons.push('Mint authority is still live: more tokens can be created')
    score += 2
  }
  if (info.freezeAuthorityLive) {
    reasons.push('Freeze authority is still live: holders can be frozen')
    score += 2
  }
  if (info.devHoldingPct !== null && info.devHoldingPct > sw.devHoldingPct) {
    reasons.push(`Developer wallet holds ${round(info.devHoldingPct)}% of supply`)
    score += 2
  }
  if (info.top10Pct !== null && info.top10Pct > sw.top10Pct) {
    reasons.push(`Top 10 holders own ${round(info.top10Pct)}% of supply`)
    score += 1
  }
  const deepLiquidity = token.totalReserveUsd !== null && token.totalReserveUsd >= sw.soldOutMaxLiquidityUsd
  if (info.devAddress && info.devHoldingPct === 0 && !deepLiquidity) {
    reasons.push('Developer wallet has already sold out')
    score += 1
  }
  if (!info.devAddress) reasons.push('Developer wallet unknown: dev-sell alerts are off for this token')

  const pools = token.topPools.slice(0, config.maxPoolsPerToken)
  const lpCovered = pools.some((p) => DEXES_WITH_LIQUIDITY_EVENTS.has(p.dex))
  if (pools.length > 0 && !lpCovered)
    reasons.push(
      'Liquidity-pull alerts are not available for this DEX yet (CoinGecko tracks PumpSwap and Meteora DAMM v2)',
    )
  if (pools.length === 0) reasons.push('No pool found: nothing to watch')

  const liquidityUsd = token.totalReserveUsd
  if (liquidityUsd !== null && liquidityUsd < 10_000) {
    const shown = liquidityUsd < 1 ? 'under $1' : `$${Math.round(liquidityUsd).toLocaleString('en-US')}`
    reasons.push(`Thin liquidity: ${shown} in pools`)
    score += 1
  }

  const riskLevel: RiskLevel = score >= 3 ? 'high' : score >= 1 ? 'medium' : 'low'

  return {
    mint: token.mint,
    symbol: token.symbol || holding?.symbol || '',
    name: token.name || holding?.name || '',
    imageUrl: token.imageUrl,
    priceUsd: token.priceUsd ?? holding?.priceUsd ?? null,
    valueUsd: holding?.valueUsd ?? null,
    ...(info.devAddress ? { devAddress: info.devAddress } : {}),
    ...(info.devHoldingPct !== null ? { devHoldingPct: info.devHoldingPct } : {}),
    ...(info.mintAuthorityLive !== null ? { mintAuthorityLive: info.mintAuthorityLive } : {}),
    ...(info.freezeAuthorityLive !== null ? { freezeAuthorityLive: info.freezeAuthorityLive } : {}),
    ...(info.top10Pct !== null ? { top10Pct: info.top10Pct } : {}),
    liquidityUsd,
    pools: pools.map((p) => p.address),
    riskLevel,
    riskReasons: reasons,
    coverage: { devSell: !!info.devAddress && pools.length > 0, lpRemove: lpCovered, whaleDump: pools.length > 0 },
    source: CG_SOURCE,
  }
}

const round = (x: number) => Math.round(x * 10) / 10
