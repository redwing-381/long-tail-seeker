import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { after, describe, it } from 'node:test'
import { createDispatcher } from '../src/alerts.ts'
import { base58Encode } from '../src/base58.ts'
import { openDb } from '../src/db.ts'
import { createApp } from '../src/server.ts'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

// Jupiter is faked; everything else (the server, SQLite) is real.
const realFetch = globalThis.fetch
let executeBody: Record<string, unknown> = {}
let lastOrderUrl: URL | null = null
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input instanceof URL ? input.href : input instanceof Request ? input.url : input)
  if (url.startsWith('https://api.jup.ag/swap/v2/order')) {
    lastOrderUrl = new URL(url)
    return Response.json({
      transaction: 'AAAA',
      requestId: 'req-1',
      inputMint: BONK,
      outputMint: USDC,
      inAmount: '8020130650',
      outAmount: '151808',
      inUsdValue: 0.152,
      outUsdValue: 0.1518,
      priceImpact: -0.21,
      slippageBps: 100,
      routePlan: [],
      router: 'okx',
    })
  }
  if (url.startsWith('https://api.jup.ag/swap/v2/execute')) return Response.json(executeBody)
  if (url.includes('coingecko.com') || url.includes('geckoterminal.com')) return Response.json({}, { status: 503 })
  return realFetch(input, init)
}) as typeof fetch

const db = openDb(':memory:')
const dispatch = createDispatcher(
  db,
  async () => 'x',
  { info() {}, warn() {} } as unknown as Console,
  async () => null,
)
const servers: Server[] = []
after(() => {
  for (const s of servers) s.close()
  globalThis.fetch = realFetch
})

async function start() {
  const app = createApp({ db, dispatch })
  servers.push(app)
  await new Promise<void>((r) => app.listen(0, r))
  const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
  return async (method: string, path: string, body?: unknown, session?: string) => {
    const res = await realFetch(base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }
}

async function signIn(call: Awaited<ReturnType<typeof start>>) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const address = base58Encode(publicKey.export({ format: 'der', type: 'spki' }).subarray(12))
  const ch = (await call('POST', '/v1/auth/siws/challenge')).json
  const text = `${ch.domain} wants you to sign in with your Solana account:\n${address}\n\n${ch.message}\n\nURI: https://x\nVersion: 1\nChain ID: solana:mainnet\nNonce: ${ch.nonce}\nIssued At: ${new Date().toISOString()}\nExpiration Time: ${new Date(Date.now() + 60_000).toISOString()}`
  const bytes = new TextEncoder().encode(text)
  const res = await call('POST', '/v1/auth/siws/verify', {
    address,
    signedMessage: Buffer.from(bytes).toString('base64'),
    signature: Buffer.from(sign(null, bytes, privateKey)).toString('base64'),
  })
  return String(res.json.session)
}

describe('exit history', () => {
  it('records a landed sale even if the server restarted between quote and execute', async () => {
    const first = await start()
    const session = await signIn(first)
    const q = await first(
      'POST',
      '/v1/exit/quote',
      { mint: BONK, amount: '8020130650', outMint: USDC, decimals: 5 },
      session,
    )
    assert.equal(q.status, 200)
    // Only Jupiter's own router: Solflare blocked sales routed through outside routers.
    assert.equal(lastOrderUrl?.searchParams.get('excludeRouters'), 'okx,dflow,jupiterz')

    const restarted = await start() // same database, fresh process state
    executeBody = {
      status: 'Success',
      signature: 'SIG123',
      code: 0,
      inputAmountResult: '8020130650',
      outputAmountResult: '151900',
    }
    const ex = await restarted('POST', '/v1/exit/execute', { signedTransaction: 'AAAA', requestId: 'req-1' }, session)
    assert.equal(ex.status, 200)

    const exits = (await restarted('GET', '/v1/exits', undefined, session)).json.exits as Record<string, unknown>[]
    assert.equal(exits.length, 1)
    assert.equal(exits[0].signature, 'SIG123')
    assert.equal(exits[0].inDecimals, 5)
    assert.equal(exits[0].outAmount, '151900')
  })

  it('does not record a sale that failed', async () => {
    const call = await start()
    const session = await signIn(call)
    await call('POST', '/v1/exit/quote', { mint: BONK, amount: '1', outMint: USDC }, session)
    executeBody = { status: 'Failed', code: -1005, error: 'Transaction expired', signature: 'SIGFAIL' }
    const ex = await call('POST', '/v1/exit/execute', { signedTransaction: 'AAAA', requestId: 'req-1' }, session)
    assert.equal(ex.json.status, 'Failed')
    assert.deepEqual((await call('GET', '/v1/exits', undefined, session)).json.exits, [])
  })

  it('refuses to execute another wallet’s quote', async () => {
    const call = await start()
    const owner = await signIn(call)
    const other = await signIn(call)
    await call('POST', '/v1/exit/quote', { mint: BONK, amount: '1', outMint: USDC }, owner)
    const ex = await call('POST', '/v1/exit/execute', { signedTransaction: 'AAAA', requestId: 'req-1' }, other)
    assert.equal(ex.status, 403)
  })
})
