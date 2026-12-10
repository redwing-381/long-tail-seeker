// Token risk cards and wallet import, cached in SQLite.
import { tokenData, tokenInfo, walletHoldings, type Holding } from './cg-data.ts'
import type { DB } from './db.ts'
import { buildTokenRisk } from './risk.ts'
import { loadTokenRisk, saveTokenRisk, setWatches, watchedMints } from './store.ts'
import type { TokenRisk } from './types.ts'

const RISK_MAX_AGE_MS = 5 * 60_000
const STABLES = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
])

export async function riskForMint(
  db: DB,
  mint: string,
  holding?: Holding,
  maxAgeMs = RISK_MAX_AGE_MS,
): Promise<TokenRisk> {
  const cached = loadTokenRisk(db, mint)
  if (cached && Date.now() - cached.updatedAt < maxAgeMs && !holding) return cached.risk
  const [data, info] = await Promise.all([tokenData(mint), tokenInfo(mint)])
  const risk = buildTokenRisk(data, info, holding)
  saveTokenRisk(db, risk)
  return risk
}

// Imports the wallet's top holdings (by value) and makes them the watch list.
export async function importWallet(db: DB, address: string): Promise<{ tokens: TokenRisk[]; skipped: number }> {
  const holdings = (await walletHoldings(address, 50)).filter((h) => !STABLES.has(h.mint))
  const results = await mapLimit(holdings, 4, async (h) => {
    try {
      return await riskForMint(db, h.mint, h)
    } catch {
      return null // token unknown to GeckoTerminal (spam/dust): skip
    }
  })
  const tokens = results.filter((r): r is TokenRisk => r !== null && r.pools.length > 0)
  // Keep tokens the user added by hand, then the imported ones.
  const manual = watchedMints(db, address).filter((m) => !holdings.some((h) => h.mint === m))
  setWatches(db, address, [...manual, ...tokens.map((t) => t.mint)])
  return { tokens: await watchList(db, address), skipped: holdings.length - tokens.length }
}

export async function addToken(db: DB, address: string, mint: string): Promise<TokenRisk> {
  const risk = await riskForMint(db, mint)
  const mints = watchedMints(db, address)
  if (!mints.includes(mint)) setWatches(db, address, [...mints, mint])
  return risk
}

export async function removeToken(db: DB, address: string, mint: string): Promise<void> {
  setWatches(
    db,
    address,
    watchedMints(db, address).filter((m) => m !== mint),
  )
}

// The watch list, with any card older than RISK_MAX_AGE_MS rebuilt from fresh data so
// prices and rule changes reach the list (not only the token page). The held value comes
// from the last wallet import, so it is kept; on a CoinGecko error the stored card stands.
export async function watchList(
  db: DB,
  address: string,
  refresh: (mint: string) => Promise<TokenRisk> = (mint) => riskForMint(db, mint, undefined, 0),
): Promise<TokenRisk[]> {
  const cards = watchedMints(db, address)
    .map((mint) => loadTokenRisk(db, mint))
    .filter((c) => c !== null)
  const out = await mapLimit(cards, 4, async (cached) => {
    if (Date.now() - cached.updatedAt < RISK_MAX_AGE_MS) return cached.risk
    try {
      const fresh = await refresh(cached.risk.mint)
      if (fresh.valueUsd === null && cached.risk.valueUsd !== null) {
        const kept = { ...fresh, valueUsd: cached.risk.valueUsd }
        saveTokenRisk(db, kept)
        return kept
      }
      return fresh
    } catch {
      return cached.risk
    }
  })
  return out
}

export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i])
    }
  })
  await Promise.all(workers)
  return out
}
