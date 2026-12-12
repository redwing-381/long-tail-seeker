import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, describe, it } from 'node:test'

// Two domains of ours: the old Railway one first (the default), then a new one.
const OLD = 'old.example.app'
const NEW = 'exitalarm.example'
process.env.SIWS_DOMAINS = `${OLD}, ${NEW}`

const { createDispatcher } = await import('../src/alerts.ts')
const { base58Encode } = await import('../src/base58.ts')
const { openDb } = await import('../src/db.ts')
const { createApp, signInDomain } = await import('../src/server.ts')

const db = openDb(':memory:')
const dispatch = createDispatcher(
  db,
  async () => 'x',
  { info() {}, warn() {} } as unknown as Console,
  async () => null,
)
const app: Server = createApp({ db, dispatch })
await new Promise<void>((r) => app.listen(0, r))
const base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`
after(() => app.close())

async function post(path: string, body: unknown, host?: string) {
  const res = await fetch(base + path, {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...(host ? { 'x-forwarded-host': host } : {}) },
    method: 'POST',
  })
  return { json: (await res.json()) as Record<string, string>, status: res.status }
}

async function signInVia(host?: string, domainOverride?: string) {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const address = base58Encode(publicKey.export({ format: 'der', type: 'spki' }).subarray(12))
  const ch = (await post('/v1/auth/siws/challenge', {}, host)).json
  const domain = domainOverride ?? ch.domain
  const text = `${domain} wants you to sign in with your Solana account:\n${address}\n\n${ch.message}\n\nURI: https://${domain}\nVersion: 1\nChain ID: solana:mainnet\nNonce: ${ch.nonce}\nIssued At: ${new Date().toISOString()}`
  const bytes = new TextEncoder().encode(text)
  const res = await post('/v1/auth/siws/verify', {
    address,
    signature: Buffer.from(sign(null, bytes, privateKey)).toString('base64'),
    signedMessage: Buffer.from(bytes).toString('base64'),
  })
  return { domain: ch.domain, status: res.status }
}

describe('sign-in on more than one domain', () => {
  it('names the host the request came in on, when it is ours', () => {
    assert.equal(signInDomain(NEW), NEW)
    assert.equal(signInDomain(`${NEW.toUpperCase()}:443`), NEW)
    assert.equal(signInDomain(`${NEW}, proxy.internal`), NEW)
    assert.equal(signInDomain('evil.example'), OLD)
    assert.equal(signInDomain(undefined), OLD)
  })

  it('signs in on the old domain and on the new one', async () => {
    assert.deepEqual(await signInVia(OLD), { domain: OLD, status: 200 })
    assert.deepEqual(await signInVia(NEW), { domain: NEW, status: 200 })
  })

  it('signs in for the domain the app names, and ignores one that is not ours', async () => {
    assert.equal((await post('/v1/auth/siws/challenge', { domain: NEW }, OLD)).json.domain, NEW)
    assert.equal((await post('/v1/auth/siws/challenge', { domain: 'evil.example' }, OLD)).json.domain, OLD)
  })

  it('refuses a sign-in message for a domain that is not ours', async () => {
    assert.equal((await signInVia(NEW, 'evil.example')).status, 401)
  })
})

describe('home page', () => {
  it('says what this server is and that it never asks for a wallet', async () => {
    const res = await fetch(base + '/')
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') ?? '', /text\/html/)
    assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'/)
    const html = await res.text()
    assert.match(html, /<title>Exit Alarm/)
    assert.match(html, /never asks you to connect a wallet/)
    assert.doesNotMatch(html, /<script/i)
  })
})
