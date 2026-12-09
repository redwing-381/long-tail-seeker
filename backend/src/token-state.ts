// Builds the detector's starting state for a token from CoinGecko data.
import { config } from './config.ts'
import { tokenData, tokenInfo, topHolders, type PoolSummary } from './cg-data.ts'
import { newTokenState, type HolderState, type TokenState } from './detector.ts'

export async function buildTokenState(mint: string): Promise<{ state: TokenState; pools: PoolSummary[] }> {
  const [data, info, holders] = await Promise.all([
    tokenData(mint),
    tokenInfo(mint),
    topHolders(mint, 20).catch(() => []),
  ])
  const devBalance =
    info.devHoldingPct !== null && data.totalSupply !== null ? (info.devHoldingPct / 100) * data.totalSupply : null
  // Labelled holders are pools/programs (e.g. "LP"); the developer is handled by R1.
  const people: HolderState[] = holders
    .filter((h) => !h.label && h.address !== info.devAddress)
    .map((h, i) => ({ address: h.address, rank: i + 1, balance: h.amount }))
  const pools = data.topPools.slice(0, config.maxPoolsPerToken)
  const state = newTokenState({
    mint,
    symbol: data.symbol || mint.slice(0, 4),
    devAddress: info.devAddress,
    devBalance,
    holders: people,
    poolReserveUsd: Object.fromEntries(
      pools.filter((p) => p.reserveUsd !== null).map((p) => [p.address, p.reserveUsd as number]),
    ),
  })
  return { state, pools }
}
