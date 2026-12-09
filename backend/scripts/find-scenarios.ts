// Finds replay candidates: recent PumpSwap / Meteora DAMM v2 pools with a large
// liquidity pull, dry-run through the detector. Prints the ones with the most alerts.
// Usage: npm run find:scenarios -- [pages=10] [minUsd=5000]
import { cg, CoinGeckoError } from '../src/coingecko.ts'
import { DEXES_WITH_LIQUIDITY_EVENTS } from '../src/config.ts'
import { dryRun } from '../src/replay.ts'

type Pool = {
  attributes: { address: string; name: string; pool_created_at: string }
  relationships: { dex: { data: { id: string } }; base_token: { data: { id: string } } }
}

const pages = Number(process.argv[2] ?? 10)
const minUsd = Number(process.argv[3] ?? 5000)
const pools: Pool[] = []
for (let page = 1; page <= pages; page++) {
  const res = await cg<{ data: Pool[] }>('/onchain/networks/solana/new_pools', { page })
  pools.push(...res.data.filter((p) => DEXES_WITH_LIQUIDITY_EVENTS.has(p.relationships.dex.data.id)))
}
console.log(`${pools.length} candidate pools`)

const found: { name: string; mint: string; pool: string; from: string; to: string; n: number; rules: string }[] = []
for (const p of pools) {
  try {
    type L = { data: { attributes: { block_timestamp: string } }[] }
    const pulls = await cg<L>(`/onchain/networks/solana/pools/${p.attributes.address}/liquidity_events`, {
      kind: 'remove',
      volume_in_usd_greater_than: minUsd,
      per_page: 5,
    })
    if (pulls.data.length === 0) continue
    const lastPull = Math.max(...pulls.data.map((d) => Date.parse(d.attributes.block_timestamp)))
    const from = new Date(Date.parse(p.attributes.pool_created_at) - 60_000).toISOString()
    const to = new Date(Math.min(lastPull + 5 * 60_000, Date.now() - 60_000)).toISOString()
    const mint = p.relationships.base_token.data.id.replace(/^solana_/, '')
    const { incidents } = await dryRun({ id: 'x', title: '', summary: '', mint, pool: p.attributes.address, from, to })
    found.push({
      name: p.attributes.name,
      mint,
      pool: p.attributes.address,
      from,
      to,
      n: incidents.length,
      rules: incidents.map((i) => `${i.rule}:${i.severity}`).join(','),
    })
    console.log(`  ${p.attributes.name}: ${incidents.length} incidents [${incidents.map((i) => i.rule).join(', ')}]`)
  } catch (e) {
    console.log(`  skip ${p.attributes.name}: ${e instanceof CoinGeckoError ? e.status : String(e).slice(0, 80)}`)
  }
}
found.sort((a, b) => b.n - a.n)
console.log('\nBest candidates:')
for (const f of found.slice(0, 8)) console.log(JSON.stringify(f))
