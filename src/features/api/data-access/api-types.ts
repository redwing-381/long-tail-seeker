// Mirrors PRD §8 and backend/src/types.ts. Change the PRD first.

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
  coverage: { devSell: boolean; lpRemove: boolean; whaleDump: boolean }
  source: string
}

export type Alert = {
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
  at: string
  replay: boolean
  source: string
}

export type Incident = Alert

export type TokenDetail = TokenRisk & { events: Incident[] }

export type ExitQuote = {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  inUsdValue: number | null
  outUsdValue: number | null
  priceImpact: number | null
  slippageBps: number | null
  route: string[]
  router: string | null
  requestId: string
  expireAt: string | null
}

export type ExitExecuteResult = { status: string; signature: string | null; error: string | null }

// A sale made through Exit Alarm that landed. Amounts are raw (smallest units).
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

// A token the signed-in wallet holds, for picking one to watch.
// A token to watch, found without an address: popular meme coins or a search (PRD §8).
export type TokenPick = {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  marketCapUsd: number | null
  liquidityUsd: number | null
  listed: boolean
  watched: boolean
}

export type WalletToken = {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  balance: number | null
  valueUsd: number | null
  watched: boolean
}

export type Scenario = {
  id: string
  title: string
  summary: string
  mint: string
  pool: string
  from: string
  to: string
}

export type ReplayRun = {
  status: 'loading' | 'running' | 'done' | 'failed'
  events: number
  processed: number
  incidents: string[]
  error?: string
}

export type Session = { session: string; address: string; expiresAt: string }
