import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { base58Decode } from '../src/base58.ts'
import { COMPUTE_HEADROOM, computeUnitLimit, withComputeHeadroom } from '../src/compute-budget.ts'

const COMPUTE_BUDGET = base58Decode('ComputeBudget111111111111111111111111111111')
const u32 = (n: number) => {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n)
  return [...b]
}

// A v0 transaction shaped like Jupiter's: set limit, set price, then the swap.
function jupiterLikeTx(opts: { limit?: number; signers?: number } = {}) {
  const signers = opts.signers ?? 1
  const keys = [...Array.from({ length: signers }, (_, i) => new Uint8Array(32).fill(i + 1)), COMPUTE_BUDGET]
  const swapProgram = new Uint8Array(32).fill(9)
  keys.push(swapProgram)
  const cb = signers
  const instructions = [
    ...(opts.limit === undefined ? [] : [[cb, 0, 5, 2, ...u32(opts.limit)]]),
    [cb, 0, 9, 3, ...u32(1103), 0, 0, 0, 0],
    [cb + 1, 1, 0, 3, 0xbb, 0x64, 0xfa],
  ]
  const message = [
    0x80, // v0
    signers,
    0,
    2,
    keys.length,
    ...keys.flatMap((k) => [...k]),
    ...new Uint8Array(32).fill(7), // blockhash
    instructions.length,
    ...instructions.flat(),
    0, // no lookup tables
  ]
  return Buffer.from([signers, ...new Uint8Array(64 * signers), ...message]).toString('base64')
}

describe('compute headroom for wallet checks', () => {
  it('raises a tight Jupiter limit so Phantom’s added checks fit', () => {
    const tx = jupiterLikeTx({ limit: 48_731 })
    assert.equal(computeUnitLimit(tx), 48_731)
    const patched = withComputeHeadroom(tx)
    assert.equal(computeUnitLimit(patched), 48_731 + COMPUTE_HEADROOM)
    // Only those four bytes change.
    const a = Buffer.from(tx, 'base64')
    const b = Buffer.from(patched, 'base64')
    assert.equal(a.length, b.length)
    assert.equal([...a].filter((v, i) => v !== b[i]).length <= 4, true)
  })

  it('never goes over the network maximum', () => {
    assert.equal(computeUnitLimit(withComputeHeadroom(jupiterLikeTx({ limit: 1_390_000 }))), 1_400_000)
  })

  it('leaves alone a transaction another signer must sign', () => {
    const tx = jupiterLikeTx({ limit: 48_731, signers: 2 })
    assert.equal(withComputeHeadroom(tx), tx)
  })

  it('leaves alone a transaction with no limit, or one it cannot read', () => {
    const tx = jupiterLikeTx()
    assert.equal(withComputeHeadroom(tx), tx)
    assert.equal(withComputeHeadroom('AAAA'), 'AAAA')
    assert.equal(withComputeHeadroom(''), '')
  })
})
