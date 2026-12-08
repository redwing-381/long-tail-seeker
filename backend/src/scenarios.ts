// Real historical rugs for the demo replay. Each one was found with
// scripts/find-rugs.ts and checked with scripts/dry-run.ts against CoinGecko data.
export type Scenario = {
  id: string
  title: string
  summary: string
  mint: string
  pool: string
  from: string // ISO, inclusive
  to: string // ISO, inclusive
  devBalanceAtStart?: number // token units, if known from history; otherwise sells are sized in USD
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'shitcoin-2026-12-08',
    title: 'Shitcoin (PumpSwap), 8 Dec 2026',
    summary: 'The developer wallet pulled $34k of liquidity 30 seconds after the pool opened, leaving $1.',
    mint: '6pbDuuU6sBmvaAEf9emJgaFJfc1FCHPT6E2QCeu7UDc4',
    pool: 'GH4zy1DvnRtRmFxn5q9GXHXSxyp2P1GxuGmuwTTEVq5W',
    from: '2026-12-08T15:34:00Z',
    to: '2026-12-08T15:45:00Z',
  },
]
