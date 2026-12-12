// Finding tokens to watch without an address: popular Solana meme coins, and search by
// name or symbol. Both come from CoinGecko and are cached here (PRD §8, TokenPick).
import { cg } from './coingecko.ts'
import type { DB } from './db.ts'
import { watchedMints } from './store.ts'

export type TokenPick = {
  mint: string
  symbol: string
  name: string
  imageUrl: string | null
  priceUsd: number | null
  marketCapUsd: number | null
  liquidityUsd: number | null
  // Listed on CoinGecko. Copycats of popular tokens usually aren't, so it's shown on every row.
  listed: boolean
  watched: boolean
}

type Pick = Omit<TokenPick, 'watched'>

// Not worth an alarm: SOL itself and the dollar stablecoins.
const SKIP = new Set([
  'So11111111111111111111111111111111111111112', // wrapped SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
])
const POPULAR_CATEGORY = 'solana-meme-coins'
const HOUR = 60 * 60_000
const SEARCH_TTL_MS = 60_000
const SEARCH_LIMIT = 10

const memo = new Map<string, { at: number; value: unknown }>()
async function remember<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T
  const value = await fn()
  memo.set(key, { at: Date.now(), value })
  // Search keys are open-ended: keep the map small.
  if (memo.size > 500) for (const k of [...memo.keys()].slice(0, 100)) if (k.startsWith('q:')) memo.delete(k)
  return value
}

export function clearDiscoverCache(): void {
  memo.clear()
}

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}

function withWatched(db: DB, address: string, picks: Pick[]): TokenPick[] {
  const watched = new Set(watchedMints(db, address))
  return picks.map((p) => ({ ...p, watched: watched.has(p.mint) }))
}

// CoinGecko coin id → Solana mint, from the full coin list (one call a day).
async function solanaMints(): Promise<Map<string, string>> {
  return remember('coin-mints', 24 * HOUR, async () => {
    type Coin = { id: string; platforms?: Record<string, string | null> }
    const list = await cg<Coin[]>('/coins/list', { include_platform: 'true' })
    return new Map(list.flatMap((c) => (c.platforms?.solana ? [[c.id, c.platforms.solana] as const] : [])))
  })
}

async function popularPicks(): Promise<Pick[]> {
  return remember('popular', HOUR, async () => {
    type Market = {
      id: string
      symbol: string
      name: string
      image: string | null
      current_price: number | null
      market_cap: number | null
    }
    const [markets, mints] = await Promise.all([
      cg<Market[]>('/coins/markets', {
        category: POPULAR_CATEGORY,
        order: 'market_cap_desc',
        page: 1,
        per_page: 20,
        vs_currency: 'usd',
      }),
      solanaMints(),
    ])
    return markets.flatMap((m) => {
      const mint = mints.get(m.id)
      if (!mint || SKIP.has(mint)) return []
      return [
        {
          imageUrl: m.image || null,
          liquidityUsd: null,
          listed: true,
          marketCapUsd: num(m.market_cap),
          mint,
          name: m.name,
          priceUsd: num(m.current_price),
          symbol: m.symbol.toUpperCase(),
        },
      ]
    })
  })
}

// Fetch the slow coin list once at startup, so the first person to open Add doesn't wait.
export function warmDiscover(): void {
  void popularPicks().catch((e: unknown) =>
    console.warn('[discover] warm-up failed', e instanceof Error ? e.message : e),
  )
}

export async function popularTokens(db: DB, address: string): Promise<TokenPick[]> {
  return withWatched(db, address, await popularPicks())
}

type SearchResponse = {
  data: {
    attributes: {
      reserve_in_usd?: string | null
      base_token_price_usd?: string | null
      quote_token_price_usd?: string | null
    }
    relationships?: { base_token?: { data?: { id: string } }; quote_token?: { data?: { id: string } } }
  }[]
  included?: {
    id: string
    attributes: {
      address: string
      name: string
      symbol: string
      image_url: string | null
      coingecko_coin_id?: string | null
    }
  }[]
}

// Pools matching the query, folded into tokens: liquidity is summed across a token's pools,
// and the price comes from its deepest pool. Listed tokens rank first: search results are full
// of copycats (a fake "Bonk" with more reported liquidity than the real one), so liquidity
// alone would put them on top.
export function picksFromSearch(res: SearchResponse, query: string): Pick[] {
  const tokens = new Map((res.included ?? []).map((t) => [t.id, t.attributes]))
  const byMint = new Map<string, Pick & { deepest: number }>()
  const q = query.toLowerCase()
  for (const pool of res.data) {
    const liquidity = num(pool.attributes.reserve_in_usd) ?? 0
    const sides = [
      [pool.relationships?.base_token?.data?.id, pool.attributes.base_token_price_usd],
      [pool.relationships?.quote_token?.data?.id, pool.attributes.quote_token_price_usd],
    ] as const
    for (const [id, price] of sides) {
      const t = id ? tokens.get(id) : undefined
      if (!t || SKIP.has(t.address)) continue
      // A pool matches on either side; keep only the side the user searched for.
      const matches =
        t.address.toLowerCase() === q || t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q)
      if (!matches) continue
      const seen = byMint.get(t.address)
      if (seen) {
        seen.liquidityUsd = (seen.liquidityUsd ?? 0) + liquidity
        if (liquidity > seen.deepest) Object.assign(seen, { deepest: liquidity, priceUsd: num(price) ?? seen.priceUsd })
      } else {
        byMint.set(t.address, {
          deepest: liquidity,
          imageUrl: t.image_url || null,
          liquidityUsd: liquidity,
          listed: !!t.coingecko_coin_id,
          marketCapUsd: null,
          mint: t.address,
          name: t.name,
          priceUsd: num(price),
          symbol: t.symbol,
        })
      }
    }
  }
  const exact = (p: Pick) => {
    const symbol = p.symbol.toLowerCase().replace(/^\$/, '')
    return p.mint.toLowerCase() === q || symbol === q.replace(/^\$/, '') ? 1 : 0
  }
  return [...byMint.values()]
    .sort(
      (a, b) =>
        Number(b.listed) - Number(a.listed) || exact(b) - exact(a) || (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0),
    )
    .slice(0, SEARCH_LIMIT)
    .map(({ deepest: _deepest, ...p }) => p)
}

export async function searchTokens(db: DB, address: string, query: string): Promise<TokenPick[]> {
  const q = query.trim()
  const picks = await remember(`q:${q.toLowerCase()}`, SEARCH_TTL_MS, async () =>
    picksFromSearch(
      await cg<SearchResponse>('/onchain/search/pools', {
        include: 'base_token,quote_token',
        network: 'solana',
        query: q,
      }),
      q,
    ),
  )
  return withWatched(db, address, picks)
}
