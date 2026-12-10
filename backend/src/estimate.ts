// Makes an alert actionable: "You hold $12.40 · selling now gets about $11.90 in USDC."
// Both numbers are real (CoinGecko wallet balance, Jupiter quote). If the wallet doesn't
// hold the token, or either call fails or is slow, there is no line (PRD rule 4).
import { walletHoldings, type Holding } from './cg-data.ts'
import { OUT_MINTS, sellValueUsd } from './exit.ts'

export type EstimateDeps = {
  holdings: (address: string) => Promise<Holding[]>
  quoteUsd: (opts: { mint: string; amount: string; outMint: string }) => Promise<number>
}

const defaultDeps: EstimateDeps = { holdings: (a) => walletHoldings(a, 50), quoteUsd: sellValueUsd }

export async function sellEstimateLine(
  address: string,
  mint: string,
  deps: EstimateDeps = defaultDeps,
  timeoutMs = 3000,
): Promise<string | null> {
  const work = async () => {
    const held = (await deps.holdings(address)).find((h) => h.mint === mint)
    if (!held?.balanceRaw || held.balanceRaw === '0') return null
    const out = await deps.quoteUsd({ mint, amount: held.balanceRaw, outMint: OUT_MINTS.USDC })
    const gets = out < 0.01 ? 'selling now gets almost nothing' : `selling now gets about ${usd(out)} in USDC`
    return held.valueUsd !== null ? `You hold ${usd(held.valueUsd)} · ${gets}.` : `${cap(gets)}.`
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs)
  })
  try {
    return await Promise.race([work().catch(() => null), timeout])
  } finally {
    clearTimeout(timer)
  }
}

export function usd(x: number): string {
  if (x < 0.01) return 'under $0.01'
  if (x < 1000) return `$${x.toFixed(2)}`
  return `$${Math.round(x).toLocaleString('en-US')}`
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
