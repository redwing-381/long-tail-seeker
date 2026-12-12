// Typed CoinGecko onchain calls used by Exit Alarm, with a small in-memory TTL cache
// so app traffic doesn't burn the 500 calls/min quota.
import { cg } from './coingecko.ts'

const NET = 'solana'
const cache = new Map<string, { at: number; value: unknown }>()

async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T
  const value = await fn()
  cache.set(key, { at: Date.now(), value })
  return value
}

const n = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const x = Number(v)
  return Number.isFinite(x) ? x : null
}
const stripNet = (id: string) => id.replace(/^solana_/, '')

// ---- wallet ----

export type Holding = {
  mint: string
  symbol: string
  name: string
  balance: number | null
  balanceRaw: string | null // smallest units, for a swap quote
  priceUsd: number | null
  valueUsd: number | null
}

// Drop a wallet's cached balances, e.g. right after it sold something.
export function forgetWalletBalances(address: string): void {
  cache.delete(`bal:${address}`)
}

export async function walletHoldings(address: string, limit = 50): Promise<Holding[]> {
  type R = { data: { attributes: { balances: Record<string, unknown>[] } } }
  const res = await cached(`bal:${address}`, 60_000, () =>
    cg<R>(`/onchain/wallets/${address}/balances`, {
      networks: NET,
      token_type: 'non_native',
      sort: 'value_usd_desc',
      per_page: limit,
    }),
  )
  return res.data.attributes.balances.slice(0, limit).map((b) => {
    const decimals = n(b.decimals) ?? 0
    const balance = n(b.balance) ?? (b.balance_raw ? Number(b.balance_raw) / 10 ** decimals : null)
    return {
      mint: String(b.address),
      symbol: String(b.symbol ?? ''),
      name: String(b.name ?? ''),
      balance,
      balanceRaw:
        typeof b.balance_raw === 'string' && /^\d+$/.test(b.balance_raw)
          ? b.balance_raw
          : balance !== null
            ? BigInt(Math.floor(balance * 10 ** decimals)).toString()
            : null,
      priceUsd: n(b.price_usd),
      valueUsd: n(b.value_usd),
    }
  })
}

// ---- token ----

export type PoolSummary = { address: string; dex: string; reserveUsd: number | null; name: string }

export type TokenData = {
  mint: string
  symbol: string
  name: string
  decimals: number
  imageUrl: string | null
  priceUsd: number | null
  totalSupply: number | null // normalised (UI units)
  totalReserveUsd: number | null
  topPools: PoolSummary[]
}

export async function tokenData(mint: string): Promise<TokenData> {
  type Pool = {
    attributes: { address: string; name: string; reserve_in_usd: string }
    relationships: { dex: { data: { id: string } } }
  }
  type R = { data: { attributes: Record<string, unknown> }; included?: (Pool & { type: string })[] }
  const res = await cached(`tok:${mint}`, 60_000, () =>
    cg<R>(`/onchain/networks/${NET}/tokens/${mint}`, { include: 'top_pools' }),
  )
  const a = res.data.attributes
  return {
    mint,
    symbol: String(a.symbol ?? ''),
    name: String(a.name ?? ''),
    decimals: n(a.decimals) ?? 0,
    imageUrl: typeof a.image_url === 'string' && a.image_url !== 'missing.png' ? a.image_url : null,
    priceUsd: n(a.price_usd),
    totalSupply: n(a.normalized_total_supply),
    totalReserveUsd: n(a.total_reserve_in_usd),
    topPools: (res.included ?? [])
      .filter((i) => i.type === 'pool')
      .map((p) => ({
        address: p.attributes.address,
        dex: p.relationships.dex.data.id,
        reserveUsd: n(p.attributes.reserve_in_usd),
        name: p.attributes.name,
      })),
  }
}

export type TokenInfo = {
  devAddress: string | null
  devHoldingPct: number | null
  mintAuthorityLive: boolean | null
  freezeAuthorityLive: boolean | null
  top10Pct: number | null
  holderCount: number | null
  gtScore: number | null
}

// CoinGecko returns authorities as "yes"/"no" strings (not null) on Solana.
const yesNo = (v: unknown): boolean | null => (v === 'yes' ? true : v === 'no' ? false : null)

export async function tokenInfo(mint: string): Promise<TokenInfo> {
  type R = {
    data: {
      attributes: Record<string, unknown> & {
        holders?: { count?: number; distribution_percentage?: { top_10?: string } | null }
      }
    }
  }
  const res = await cached(`info:${mint}`, 5 * 60_000, () => cg<R>(`/onchain/networks/${NET}/tokens/${mint}/info`))
  const a = res.data.attributes
  return {
    devAddress: typeof a.developer_address === 'string' && a.developer_address ? a.developer_address : null,
    devHoldingPct: n(a.developer_holding_percentage),
    mintAuthorityLive: yesNo(a.mint_authority),
    freezeAuthorityLive: yesNo(a.freeze_authority),
    top10Pct: n(a.holders?.distribution_percentage?.top_10),
    holderCount: n(a.holders?.count),
    gtScore: n(a.gt_score),
  }
}

export type Holder = { address: string; amount: number; pct: number | null; label: string | null }

export async function topHolders(mint: string, count = 10): Promise<Holder[]> {
  type R = {
    data: { attributes: { holders: { address: string; amount: string; percentage: string; label?: string | null }[] } }
  }
  const res = await cached(`holders:${mint}`, 5 * 60_000, () =>
    cg<R>(`/onchain/networks/${NET}/tokens/${mint}/top_holders`, { holders: count }),
  )
  return res.data.attributes.holders.map((h) => ({
    address: h.address,
    amount: Number(h.amount),
    pct: n(h.percentage),
    label: h.label ?? null,
  }))
}

// ---- pools ----

export async function poolReserveUsd(pool: string): Promise<number | null> {
  type R = { data: { attributes: { reserve_in_usd: string } } }
  const res = await cg<R>(`/onchain/networks/${NET}/pools/${pool}`)
  return n(res.data.attributes.reserve_in_usd)
}

export type RawLiquidityEvent = { tx: string; from: string; kind: 'add' | 'remove'; usd: number; at: number }

export async function liquidityEvents(
  pool: string,
  opts: { kind?: 'add' | 'remove'; minUsd?: number; perPage?: number; cursor?: string } = {},
) {
  type R = { data: { attributes: Record<string, string> }[]; meta?: { next_cursor: string | null } }
  const res = await cg<R>(`/onchain/networks/${NET}/pools/${pool}/liquidity_events`, {
    kind: opts.kind,
    volume_in_usd_greater_than: opts.minUsd,
    per_page: opts.perPage ?? 50,
    cursor: opts.cursor,
  })
  const events: RawLiquidityEvent[] = res.data.map((e) => ({
    tx: e.attributes.tx_hash,
    from: e.attributes.tx_from_address,
    kind: e.attributes.kind as 'add' | 'remove',
    usd: Number(e.attributes.volume_in_usd),
    at: Date.parse(e.attributes.block_timestamp),
  }))
  return { events, next: res.meta?.next_cursor ?? null }
}

export type RawTrade = { tx: string; from: string; side: 'buy' | 'sell'; baseAmount: number; usd: number; at: number }

// Trades for a pool within [from, to] (ISO strings), oldest first. Follows the cursor.
export async function tradesInRange(pool: string, from: string, to: string, maxPages = 10): Promise<RawTrade[]> {
  type R = { data: { attributes: Record<string, string> }[]; meta?: { next_cursor: string | null } }
  const out: RawTrade[] = []
  let cursor: string | undefined
  for (let page = 0; page < maxPages; page++) {
    // The endpoint wants UNIX seconds or minute-precision ISO; send seconds.
    const sec = (iso: string) => Math.floor(Date.parse(iso) / 1000)
    const res = await cg<R>(`/onchain/networks/${NET}/pools/${pool}/trades/range`, {
      from: sec(from),
      to: sec(to),
      per_page: 300,
      cursor,
    })
    for (const t of res.data) {
      const a = t.attributes
      const side = a.kind === 'sell' ? 'sell' : 'buy'
      out.push({
        tx: a.tx_hash,
        from: a.tx_from_address,
        side,
        // For a sell the base token is what was sold; for a buy it's what was received.
        baseAmount: Number(side === 'sell' ? a.from_token_amount : a.to_token_amount),
        usd: Number(a.volume_in_usd),
        at: Date.parse(a.block_timestamp),
      })
    }
    if (!res.meta?.next_cursor) break
    cursor = res.meta.next_cursor
  }
  return out.sort((x, y) => x.at - y.at)
}

export { stripNet }
