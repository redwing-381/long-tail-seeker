// S1 spike: find real recent liquidity pulls on PumpSwap / Meteora DAMM v2 pools,
// as candidates for the replay scenario (PRD flow F4).
// Usage: npm run find:rugs -- [pages=5] [minUsd=2000]
import { cg, CoinGeckoError } from '../src/coingecko.ts'

type Pool = {
  attributes: { address: string; name: string; reserve_in_usd: string; pool_created_at: string }
  relationships: { dex: { data: { id: string } } }
}
type LiqEvent = { attributes: Record<string, string> }

const pages = Number(process.argv[2] ?? 5)
const minUsd = Number(process.argv[3] ?? 2000)
const LIQ_DEXES = new Set(['pumpswap', 'meteora-damm-v2'])

const candidates: Pool[] = []
for (let page = 1; page <= pages; page++) {
  const res = await cg<{ data: Pool[] }>('/onchain/networks/solana/new_pools', { page })
  candidates.push(...res.data.filter((p) => LIQ_DEXES.has(p.relationships.dex.data.id)))
}
console.log(`${candidates.length} PumpSwap/Meteora DAMM v2 pools among ${pages} pages of new pools`)

for (const p of candidates) {
  try {
    const res = await cg<{ data: LiqEvent[] }>(
      `/onchain/networks/solana/pools/${p.attributes.address}/liquidity_events`,
      {
        kind: 'remove',
        volume_in_usd_greater_than: minUsd,
        per_page: 5,
      },
    )
    if (res.data.length === 0) continue
    const reserve = Number(p.attributes.reserve_in_usd).toFixed(0)
    console.log(
      `\n${p.attributes.name}  pool ${p.attributes.address}  created ${p.attributes.pool_created_at}  reserve now $${reserve}`,
    )
    for (const e of res.data) {
      const a = e.attributes
      console.log(
        `  ${a.block_timestamp} remove $${Number(a.volume_in_usd).toFixed(0)} by ${a.tx_from_address} tx ${a.tx_hash}`,
      )
    }
  } catch (e) {
    console.log(`skip ${p.attributes.name}: ${e instanceof CoinGeckoError ? e.status : e}`)
  }
}
