// Shared shapes. These mirror PRD §8; change the PRD first.

export type RiskLevel = 'low' | 'medium' | 'high'
export type Rule = 'DEV_SELL' | 'LP_REMOVE' | 'WHALE_DUMP'
export type Severity = 'warn' | 'critical'

export type TokenRisk = {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  valueUsd: number | null
  devAddress?: string
  devHoldingPct?: number
  mintAuthorityLive?: boolean
  freezeAuthorityLive?: boolean
  top10Pct?: number
  liquidityUsd: number | null
  pools: string[]
  riskLevel: RiskLevel
  riskReasons: string[]
  // Which live rules can run for this token, so the app can be honest about coverage.
  coverage: { devSell: boolean; lpRemove: boolean; whaleDump: boolean }
  source: string
}

export type Incident = {
  id: string
  mint: string
  symbol: string
  pool: string | null
  rule: Rule
  severity: Severity
  title: string
  body: string
  amountUsd?: number
  pct?: number
  txSignature: string
  at: string // ISO time of the onchain event
  replay: boolean
  source: string
}

export type Alert = Incident

// Inputs to the detector, normalised from the WebSocket / REST payloads.
export type TradeEvent = {
  kind: 'trade'
  pool: string
  tx: string
  from: string
  side: 'buy' | 'sell'
  baseAmount: number
  usd: number
  at: number // unix ms
}

export type LiquidityEvent = {
  kind: 'liquidity'
  pool: string
  tx: string
  from: string
  side: 'add' | 'remove'
  usd: number
  at: number // unix ms
}

export type ChainEvent = TradeEvent | LiquidityEvent

// A sale made through Exit Alarm that landed on-chain. Amounts are raw (smallest units).
export type ExitRecord = {
  signature: string
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  inAmount: string
  inDecimals: number | null
  outMint: string
  outAmount: string
  inUsd: number | null
  outUsd: number | null
  at: number
}
