// Exit swaps through Jupiter Swap API V2 (/order then /execute). The app shows the
// quote, the user signs with their wallet, and only then do we submit (PRD rule 2).
// Works keyless at 0.5 RPS; set JUPITER_API_KEY for more.

const BASE = 'https://api.jup.ag/swap/v2'

export const OUT_MINTS = {
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  SOL: 'So11111111111111111111111111111111111111112',
} as const

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' }
  if (process.env.JUPITER_API_KEY) h['x-api-key'] = process.env.JUPITER_API_KEY
  return h
}

export type ExitQuote = {
  inputMint: string
  outputMint: string
  inAmount: string
  outAmount: string
  inUsdValue: number | null
  outUsdValue: number | null
  // Percent, negative = loss (checked 2026-12-09: -0.109 = 0.109% vs in/out USD). Jupiter's priceImpactPct is a fraction.
  priceImpact: number | null
  slippageBps: number | null
  route: string[]
  router: string | null
  requestId: string
  expireAt: string | null
}

export type ExitErrorCode = 'NO_ROUTE' | 'INSUFFICIENT_FUNDS' | 'UPSTREAM'

export class ExitError extends Error {
  readonly code: ExitErrorCode
  constructor(code: ExitErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

// Orders quoted for a wallet, kept briefly so /execute can check the order is that
// wallet's and record the sale for its history. Jupiter's transactions expire in about a
// minute, so 10 minutes is plenty; a restart only loses the history entry, not the sale.
export type PendingOrder = {
  address: string
  mint: string
  outMint: string
  inDecimals: number | null
  quote: ExitQuote
  at: number
}
const ORDER_TTL_MS = 10 * 60_000
const orders = new Map<string, PendingOrder>()

export function rememberOrder(order: PendingOrder): void {
  const cutoff = Date.now() - ORDER_TTL_MS
  for (const [id, o] of orders) if (o.at < cutoff) orders.delete(id)
  orders.set(order.quote.requestId, order)
}

export function pendingOrder(requestId: string): PendingOrder | null {
  const o = orders.get(requestId)
  return o && o.at >= Date.now() - ORDER_TTL_MS ? o : null
}

// amount is in the token's smallest unit (raw), as a string.
export async function exitQuote(opts: {
  mint: string
  amount: string
  outMint: string
  taker: string
}): Promise<{ quote: ExitQuote; swapTx: string }> {
  const url = new URL(`${BASE}/order`)
  url.searchParams.set('inputMint', opts.mint)
  url.searchParams.set('outputMint', opts.outMint)
  url.searchParams.set('amount', opts.amount)
  url.searchParams.set('taker', opts.taker)
  const res = await fetch(url, { headers: headers() })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok || body.errorCode || body.error) {
    const message = String(body.errorMessage ?? body.error ?? `Jupiter ${res.status}`)
    const code: ExitErrorCode = /insufficient/i.test(message)
      ? 'INSUFFICIENT_FUNDS'
      : /route|liquidity|no.*found/i.test(message)
        ? 'NO_ROUTE'
        : 'UPSTREAM'
    throw new ExitError(code, message)
  }
  if (typeof body.transaction !== 'string' || !body.transaction)
    throw new ExitError('NO_ROUTE', 'No exit route for this token right now')
  const plan = Array.isArray(body.routePlan) ? (body.routePlan as { swapInfo?: { label?: string } }[]) : []
  return {
    swapTx: body.transaction,
    quote: {
      inputMint: String(body.inputMint ?? opts.mint),
      outputMint: String(body.outputMint ?? opts.outMint),
      inAmount: String(body.inAmount),
      outAmount: String(body.outAmount),
      inUsdValue: num(body.inUsdValue),
      outUsdValue: num(body.outUsdValue),
      priceImpact: num(body.priceImpact),
      slippageBps: num(body.slippageBps),
      route: plan.map((p) => p.swapInfo?.label ?? '?'),
      router: typeof body.router === 'string' ? body.router : typeof body.swapType === 'string' ? body.swapType : null,
      requestId: String(body.requestId),
      expireAt: typeof body.expireAt === 'string' ? body.expireAt : null,
    },
  }
}

// What selling `amount` (raw) would return right now, in USD. A quote only: no taker, so
// Jupiter builds no transaction. Used to make alerts actionable; never signs anything.
export async function sellValueUsd(opts: { mint: string; amount: string; outMint: string }): Promise<number> {
  const url = new URL(`${BASE}/order`)
  url.searchParams.set('inputMint', opts.mint)
  url.searchParams.set('outputMint', opts.outMint)
  url.searchParams.set('amount', opts.amount)
  const res = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(2500) })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  const out = num(body.outUsdValue)
  if (!res.ok || body.errorCode || body.error || out === null)
    throw new ExitError('NO_ROUTE', String(body.errorMessage ?? body.error ?? `Jupiter ${res.status}`))
  return out
}

export async function exitExecute(opts: { signedTransaction: string; requestId: string }) {
  const res = await fetch(`${BASE}/execute`, { method: 'POST', headers: headers(), body: JSON.stringify(opts) })
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new ExitError('UPSTREAM', String(body.error ?? body.errorMessage ?? `Jupiter ${res.status}`))
  return {
    status: String(body.status ?? 'Unknown'),
    signature: typeof body.signature === 'string' ? body.signature : null,
    error: typeof body.error === 'string' ? body.error : null,
    inputAmountResult: body.inputAmountResult ?? null,
    outputAmountResult: body.outputAmountResult ?? null,
  }
}

const num = (v: unknown): number | null =>
  v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null
