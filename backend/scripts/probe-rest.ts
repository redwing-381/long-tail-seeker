// S1 spike, REST half: does the hackathon key work, and what do liquidity events,
// token info and top holders look like on real Solana pools?
import { cg, CoinGeckoError } from '../src/coingecko.ts'

type Pool = {
  id: string
  attributes: { address: string; name: string; reserve_in_usd: string }
  relationships: { base_token: { data: { id: string } }; dex: { data: { id: string } } }
}

const LIQ_DEXES = ['pumpswap', 'meteora-damm-v2']

async function step<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    const out = await fn()
    console.log(`OK   ${label}`)
    return out
  } catch (e) {
    console.log(`FAIL ${label}: ${e instanceof CoinGeckoError ? `${e.status} ${e.body.slice(0, 200)}` : e}`)
    return undefined
  }
}

const key = await step('GET /key (plan check)', () => cg<Record<string, unknown>>('/key'))
if (key) console.log('     ', JSON.stringify(key))

const trending = await step('GET trending Solana pools', () =>
  cg<{ data: Pool[] }>('/onchain/networks/solana/trending_pools', { duration: '24h', page: 1 }),
)
const pools = trending?.data ?? []
console.log('      dexes seen:', [...new Set(pools.map((p) => p.relationships.dex.data.id))].join(', '))

const liqPools = pools.filter((p) => LIQ_DEXES.includes(p.relationships.dex.data.id)).slice(0, 3)
for (const p of liqPools) {
  const ev = await step(`liquidity_events ${p.attributes.name} (${p.relationships.dex.data.id})`, () =>
    cg<{ data: { attributes: Record<string, string> }[] }>(
      `/onchain/networks/solana/pools/${p.attributes.address}/liquidity_events`,
      { per_page: 5 },
    ),
  )
  for (const e of ev?.data ?? []) {
    const a = e.attributes
    console.log(
      `      ${a.block_timestamp} ${a.kind} $${Number(a.volume_in_usd).toFixed(0)} from ${a.tx_from_address?.slice(0, 6)}… tx ${a.tx_hash?.slice(0, 10)}…`,
    )
  }
  if (ev && ev.data.length === 0) console.log('      (no events)')
}

const nonLiq = pools.find((p) => !LIQ_DEXES.includes(p.relationships.dex.data.id))
if (nonLiq) {
  await step(`liquidity_events on unsupported DEX ${nonLiq.relationships.dex.data.id} (expect 400)`, () =>
    cg(`/onchain/networks/solana/pools/${nonLiq.attributes.address}/liquidity_events`, { per_page: 1 }),
  )
}

const sample = liqPools[0] ?? pools[0]
if (sample) {
  const mint = sample.relationships.base_token.data.id.replace(/^solana_/, '')
  const info = await step(`token info ${mint.slice(0, 6)}…`, () =>
    cg<{ data: { attributes: Record<string, unknown> } }>(`/onchain/networks/solana/tokens/${mint}/info`),
  )
  if (info) {
    const a = info.data.attributes
    const pick = [
      'symbol',
      'developer_address',
      'developer_holding_percentage',
      'mint_authority',
      'freeze_authority',
      'gt_score',
      'is_honeypot',
    ]
    console.log('     ', JSON.stringify(Object.fromEntries(pick.map((k) => [k, a[k]]))))
    console.log('      holders:', JSON.stringify(a.holders))
  }
  const top = await step(`top_holders ${mint.slice(0, 6)}…`, () =>
    cg<{ data: { attributes: { holders: { address: string; percentage: string }[] } } }>(
      `/onchain/networks/solana/tokens/${mint}/top_holders`,
      { holders: 10 },
    ),
  )
  const h = top?.data.attributes.holders ?? []
  console.log(`      ${h.length} holders; first: ${JSON.stringify(h[0])}`)
}
