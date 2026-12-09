// S1 spike, WebSocket half: does the hackathon key open the stream, and do Solana
// OnchainTrade messages carry txf (sender) and ty (b/s)?
import { cg, streamUrl } from '../src/coingecko.ts'

const SECONDS = Number(process.argv[2] ?? 45)

const trending = await cg<{ data: { attributes: { address: string; name: string } }[] }>(
  '/onchain/networks/solana/trending_pools',
  { duration: '1h', page: 1 },
)
const pools = trending.data.slice(0, 5).map((p) => p.attributes)
console.log('Watching:', pools.map((p) => p.name).join(' | '))

const identifier = JSON.stringify({ channel: 'OnchainTrade' })
const ws = new WebSocket(streamUrl())
let trades = 0
let withTxf = 0
const types: Record<string, number> = {}
let firstTrade: unknown

ws.onopen = () => ws.send(JSON.stringify({ command: 'subscribe', identifier }))
ws.onerror = (e) => console.log('WS error:', (e as ErrorEvent).message ?? e.type)
ws.onclose = (e) => console.log(`WS closed code=${e.code} reason=${e.reason}`)
ws.onmessage = (ev) => {
  const msg = JSON.parse(String(ev.data))
  if (msg.type === 'ping') return
  if (msg.c === 'G2') {
    trades++
    if (msg.txf) withTxf++
    types[msg.ty] = (types[msg.ty] ?? 0) + 1
    firstTrade ??= msg
    return
  }
  console.log('control:', JSON.stringify(msg).slice(0, 200))
  if (msg.type === 'confirm_subscription') {
    ws.send(
      JSON.stringify({
        command: 'message',
        identifier,
        data: JSON.stringify({
          'network_id:pool_addresses': pools.map((p) => `solana:${p.address}`),
          action: 'set_pools',
        }),
      }),
    )
  }
}

setTimeout(() => {
  console.log(`\n${SECONDS}s: ${trades} trades, ${withTxf} with txf, types ${JSON.stringify(types)}`)
  console.log('first trade:', JSON.stringify(firstTrade))
  ws.close()
}, SECONDS * 1000)
