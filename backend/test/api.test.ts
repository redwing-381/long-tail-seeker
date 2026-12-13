import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, describe, it } from 'node:test'
import { createDispatcher } from '../src/alerts.ts'
import { base58Encode } from '../src/base58.ts'
import { openDb } from '../src/db.ts'
import { createApp } from '../src/server.ts'
import * as store from '../src/store.ts'
import type { Incident } from '../src/types.ts'

const db = openDb(':memory:')
const pushes: { token: string; title: string }[] = []
const dispatch = createDispatcher(
  db,
  async (m) => {
    pushes.push({ token: m.token, title: m.title })
    return 'msg-id'
  },
  { info() {}, warn() {} } as unknown as Console,
  async () => null,
)
const app = createApp({ db, dispatch })
let base = ''

before(async () => {
  await new Promise<void>((r) => app.listen(0, r))
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
})
after(() => app.close())

const call = async (method: string, path: string, body?: unknown, session?: string) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

function wallet() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const address = base58Encode(publicKey.export({ format: 'der', type: 'spki' }).subarray(12))
  return { address, sign: (m: Uint8Array) => Buffer.from(sign(null, m, privateKey)).toString('base64') }
}

async function signIn(w: ReturnType<typeof wallet>, nonceOverride?: string) {
  const ch = await call('POST', '/v1/auth/siws/challenge')
  const nonce = nonceOverride ?? String(ch.json.nonce)
  const issued = new Date().toISOString()
  const text = `${ch.json.domain} wants you to sign in with your Solana account:\n${w.address}\n\n${ch.json.message}\n\nURI: exp://app/\nVersion: 1\nChain ID: solana:mainnet\nNonce: ${nonce}\nIssued At: ${issued}\nExpiration Time: ${new Date(Date.now() + 60_000).toISOString()}`
  const bytes = new TextEncoder().encode(text)
  return call('POST', '/v1/auth/siws/verify', {
    address: w.address,
    signedMessage: Buffer.from(bytes).toString('base64'),
    signature: w.sign(bytes),
  })
}

describe('API', () => {
  it('answers health without auth', async () => {
    const r = await call('GET', '/health')
    assert.equal(r.status, 200)
    assert.equal(r.json.ok, true)
  })

  it('serves the app icon and Digital Asset Links for wallets', async () => {
    const icon = await fetch(base + '/icon.png')
    assert.equal(icon.status, 200)
    assert.equal(icon.headers.get('content-type'), 'image/png')
    const png = Buffer.from(await icon.arrayBuffer())
    assert.equal(png.subarray(1, 4).toString(), 'PNG')

    const links = await fetch(base + '/.well-known/assetlinks.json')
    // Exactly this: wallets using Solana Mobile's verifier reject "application/json; charset=utf-8".
    assert.equal(links.headers.get('content-type'), 'application/json')
    const body = (await links.json()) as { target: { package_name: string; sha256_cert_fingerprints: string[] } }[]
    assert.equal(body[0].target.package_name, 'com.redwing381.exitalarm')
    assert.match(body[0].target.sha256_cert_fingerprints[0], /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/)
    // Never the public React Native debug key, which anyone can sign with.
    assert.ok(!body[0].target.sha256_cert_fingerprints.some((f) => f.startsWith('FA:C6:17:45:DC:09')))
  })

  it('signs the challenge for the server host, so the wallet sees one origin', async () => {
    const ch = await call('POST', '/v1/auth/siws/challenge')
    assert.equal(ch.json.domain, 'long-tail-seeker-production.up.railway.app')
  })

  it("lists only this wallet's sales, newest first", async () => {
    const a = wallet()
    const b = wallet()
    const session = String((await signIn(a)).json.session)
    const sale = (signature: string, at: number) => ({
      signature,
      mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      symbol: 'Bonk',
      name: 'Bonk',
      imageUrl: null,
      inAmount: '14258010050',
      inDecimals: 5,
      outMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      outAmount: '269000',
      inUsd: 0.27,
      outUsd: 0.269,
      at,
    })
    store.insertExit(db, a.address, sale('sigOld', 1000))
    store.insertExit(db, a.address, sale('sigNew', 2000))
    store.insertExit(db, a.address, sale('sigNew', 2000)) // same signature twice: one row
    store.insertExit(db, b.address, sale('sigOther', 3000))

    assert.equal((await call('GET', '/v1/exits')).status, 401)
    const r = await call('GET', '/v1/exits', undefined, session)
    assert.equal(r.status, 200)
    const exits = r.json.exits as { signature: string; inDecimals: number }[]
    assert.deepEqual(
      exits.map((e) => e.signature),
      ['sigNew', 'sigOld'],
    )
    assert.equal(exits[0].inDecimals, 5)
  })

  it('signs in with SIWS and refuses a reused nonce', async () => {
    const w = wallet()
    const ok = await signIn(w)
    assert.equal(ok.status, 200)
    assert.equal(ok.json.address, w.address)
    assert.equal(typeof ok.json.session, 'string')

    const ch = await call('POST', '/v1/auth/siws/challenge')
    const first = await signIn(w, String(ch.json.nonce))
    const replayed = await signIn(w, String(ch.json.nonce))
    assert.equal(first.status, 200)
    assert.equal(replayed.status, 401)
  })

  it('rejects a forged signature', async () => {
    const victim = wallet()
    const attacker = wallet()
    const ch = await call('POST', '/v1/auth/siws/challenge')
    const bytes = new TextEncoder().encode(
      `${ch.json.domain} wants you to sign in with your Solana account:\n${victim.address}\n\nx\n\nNonce: ${ch.json.nonce}`,
    )
    const r = await call('POST', '/v1/auth/siws/verify', {
      address: victim.address,
      signedMessage: Buffer.from(bytes).toString('base64'),
      signature: attacker.sign(bytes),
    })
    assert.equal(r.status, 401)
  })

  it('protects routes and only lets you watch your own wallet', async () => {
    assert.equal((await call('GET', '/v1/watch')).status, 401)
    assert.equal((await call('GET', '/v1/watch', undefined, 'not-a-session')).status, 401)
    const w = wallet()
    const { json } = await signIn(w)
    const other = wallet()
    const r = await call('POST', '/v1/watch', { wallet: other.address }, String(json.session))
    assert.equal(r.status, 403)
  })

  it('validates input', async () => {
    const { json } = await signIn(wallet())
    const s = String(json.session)
    assert.equal((await call('POST', '/v1/devices', { pushToken: 'abc', platform: 'ios' }, s)).status, 400)
    assert.equal((await call('POST', '/v1/watch/tokens', { mint: 'nope' }, s)).status, 400)
    assert.equal((await call('POST', '/v1/exit/quote', { mint: 'x', amount: '-1', outMint: 'y' }, s)).status, 400)
  })

  it('pushes a live alert to watchers and shows it in their feed', async () => {
    const w = wallet()
    const { json } = await signIn(w)
    const s = String(json.session)
    assert.equal((await call('POST', '/v1/devices', { pushToken: 'device-1', platform: 'android' }, s)).status, 200)
    store.setWatches(db, w.address, ['MintZ'])
    const inc: Incident = {
      id: 'inc-1',
      mint: 'MintZ',
      symbol: 'Z',
      pool: 'P',
      rule: 'LP_REMOVE',
      severity: 'critical',
      title: '⚠ Z: 85% of liquidity pulled',
      body: 'b',
      amountUsd: 85_000,
      pct: 85,
      txSignature: 'sigZ',
      at: new Date().toISOString(),
      replay: false,
      source: 'GeckoTerminal',
    }
    assert.deepEqual(await dispatch(inc), { stored: true, pushed: 1 })
    assert.deepEqual(await dispatch(inc), { stored: false, pushed: 0 }, 'duplicate tx is not pushed twice')
    assert.equal(pushes.at(-1)?.token, 'device-1')
    const feed = await call('GET', '/v1/alerts', undefined, s)
    const alerts = feed.json.alerts as Incident[]
    assert.equal(alerts.length, 1)
    assert.equal(alerts[0].txSignature, 'sigZ')
  })

  it('lists replay scenarios and refuses unknown ones', async () => {
    const list = await call('GET', '/v1/demo/scenarios')
    assert.ok((list.json.scenarios as unknown[]).length >= 1)
    const { json } = await signIn(wallet())
    assert.equal((await call('POST', '/v1/demo/replay', { scenarioId: 'nope' }, String(json.session))).status, 400)
  })
})
