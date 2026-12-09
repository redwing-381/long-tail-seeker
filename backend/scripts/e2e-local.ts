// Drives a running backend end to end with a throwaway wallet:
// sign in, (optionally) register a device, add a token, read its risk card,
// start a replay and print the resulting alerts.
// Usage: npm run e2e -- [baseUrl=http://localhost:8787] [fcmDeviceToken]
import { generateKeyPairSync, sign } from 'node:crypto'
import { base58Encode } from '../src/base58.ts'
import { SCENARIOS } from '../src/scenarios.ts'

const base = process.argv[2] ?? 'http://localhost:8787'
const deviceToken = process.argv[3]
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const address = base58Encode(publicKey.export({ format: 'der', type: 'spki' }).subarray(12))
let session = ''

async function call(method: string, path: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = (await res.json()) as Record<string, any>
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`)
  return json
}

const ch = await call('POST', '/v1/auth/siws/challenge')
const msg = new TextEncoder().encode(
  `${ch.domain} wants you to sign in with your Solana account:\n${address}\n\n${ch.message}\n\nURI: exp://e2e/\nVersion: 1\nChain ID: solana:mainnet\nNonce: ${ch.nonce}\nIssued At: ${new Date().toISOString()}\nExpiration Time: ${new Date(Date.now() + 60_000).toISOString()}`,
)
const v = await call('POST', '/v1/auth/siws/verify', {
  address,
  signedMessage: Buffer.from(msg).toString('base64'),
  signature: Buffer.from(sign(null, msg, privateKey)).toString('base64'),
})
session = v.session
console.log('signed in as', address)

if (deviceToken) {
  await call('POST', '/v1/devices', { pushToken: deviceToken, platform: 'android' })
  console.log('device registered')
}

const scenario = SCENARIOS[0]
const added = await call('POST', '/v1/watch/tokens', { mint: scenario.mint })
console.log('added', added.token.symbol, added.token.riskLevel, added.token.riskReasons)
const card = await call('GET', `/v1/tokens/${scenario.mint}`)
console.log('risk card keys:', Object.keys(card).join(', '))

const { runId } = await call('POST', '/v1/demo/replay', { scenarioId: scenario.id })
for (let i = 0; i < 60; i++) {
  const run = await call('GET', `/v1/demo/runs/${runId}`)
  if (run.status === 'done' || run.status === 'failed') {
    console.log(
      `replay ${run.status}: ${run.processed}/${run.events} events, ${run.incidents.length} incidents`,
      run.error ?? '',
    )
    break
  }
  await new Promise((r) => setTimeout(r, 1000))
}
const feed = await call('GET', '/v1/alerts')
for (const a of feed.alerts)
  console.log(`alert: ${a.title} | ${a.body} | tx ${a.txSignature.slice(0, 12)}… | replay=${a.replay}`)
console.log('health:', JSON.stringify(await call('GET', '/health')))
