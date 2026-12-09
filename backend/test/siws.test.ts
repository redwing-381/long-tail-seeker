import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, it } from 'node:test'
import { base58Decode, base58Encode, isSolanaAddress } from '../src/base58.ts'
import { checkSiws } from '../src/siws.ts'

function wallet() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(12)
  return { address: base58Encode(raw), signBytes: (m: Uint8Array) => new Uint8Array(sign(null, m, privateKey)) }
}

function message(address: string, nonce: string, domain = 'long-tail-seeker', expires = '2026-12-08T16:01:00.000Z') {
  return new TextEncoder().encode(
    `${domain} wants you to sign in with your Solana account:\n${address}\n\nSign in to Exit Alarm\n\nURI: exp://app/\nVersion: 1\nChain ID: solana:mainnet\nNonce: ${nonce}\nIssued At: 2026-12-08T16:00:00.000Z\nExpiration Time: ${expires}`,
  )
}

const now = new Date('2026-12-08T16:00:30Z')

describe('base58', () => {
  it('round-trips and validates addresses', () => {
    const w = wallet()
    assert.equal(base58Encode(base58Decode(w.address)), w.address)
    assert.ok(isSolanaAddress(w.address))
    assert.ok(isSolanaAddress('So11111111111111111111111111111111111111112'))
    assert.ok(!isSolanaAddress('not-an-address'))
  })
})

describe('checkSiws', () => {
  it('accepts a correctly signed message and returns its nonce', () => {
    const w = wallet()
    const m = message(w.address, 'abc123')
    const r = checkSiws({
      address: w.address,
      signedMessage: m,
      signature: w.signBytes(m),
      expectedDomain: 'long-tail-seeker',
      now,
    })
    assert.ok(r.ok)
    assert.equal(r.ok && r.fields.nonce, 'abc123')
  })
  it('rejects a signature from another wallet', () => {
    const w = wallet()
    const other = wallet()
    const m = message(w.address, 'abc123')
    const r = checkSiws({
      address: w.address,
      signedMessage: m,
      signature: other.signBytes(m),
      expectedDomain: 'long-tail-seeker',
      now,
    })
    assert.deepEqual(r, { ok: false, reason: 'Bad signature' })
  })
  it('rejects the wrong domain, a mismatched address and an expired message', () => {
    const w = wallet()
    const bad = (m: Uint8Array, address = w.address) =>
      checkSiws({ address, signedMessage: m, signature: w.signBytes(m), expectedDomain: 'long-tail-seeker', now })
    assert.equal((bad(message(w.address, 'n', 'evil.example')) as { reason: string }).reason, 'Wrong sign-in domain')
    assert.equal(
      (bad(message(w.address, 'n'), wallet().address) as { reason: string }).reason,
      'Address does not match the signed message',
    )
    assert.equal(
      (bad(message(w.address, 'n', 'long-tail-seeker', '2026-12-08T15:59:00Z')) as { reason: string }).reason,
      'Sign-in message expired',
    )
  })
})
