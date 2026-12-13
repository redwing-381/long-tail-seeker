// Jupiter sets the swap's compute-unit limit to what its simulation used, with little to spare.
// Wallets add their own instructions when they sign: Phantom appends two Lighthouse guard checks
// (~11k compute units). With the tight limit those checks run out of compute, and the sale fails
// on-chain with "Computational budget exceeded" (seen 2026-12-13). We raise the limit before the
// wallet sees the transaction. Unused units cost nothing extra in base fee; the priority fee grows
// by price × headroom, about 100 lamports at Jupiter's usual price.

import { base58Decode } from './base58.ts'

export const COMPUTE_HEADROOM = 100_000
const MAX_COMPUTE_UNITS = 1_400_000
const COMPUTE_BUDGET_PROGRAM = base58Decode('ComputeBudget111111111111111111111111111111')
const SET_COMPUTE_UNIT_LIMIT = 2

// Solana's compact-u16 length prefix.
function compactU16(bytes: Uint8Array, at: number): [value: number, next: number] {
  let value = 0
  for (let i = 0; i < 3; i++) {
    const b = bytes[at + i]
    value |= (b & 0x7f) << (7 * i)
    if (!(b & 0x80)) return [value, at + i + 1]
  }
  throw new Error('Bad compact-u16')
}

const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i])

// Where the 4-byte compute-unit limit sits in the transaction, or -1 when there is nothing safe
// to change: another signer must sign it too (it may already have, and changing the message
// would break that signature), there is no limit instruction, or it can't be read.
function limitOffset(tx: Uint8Array): number {
  try {
    let [sigCount, at] = compactU16(tx, 0)
    at += 64 * sigCount
    if (tx[at] & 0x80) at++ // versioned message prefix
    if (tx[at] !== 1) return -1 // required signatures: the user's only
    at += 3 // message header
    const [keyCount, keysAt] = compactU16(tx, at)
    const key = (k: number) => tx.subarray(keysAt + 32 * k, keysAt + 32 * k + 32)
    at = keysAt + 32 * keyCount + 32 // keys, then the recent blockhash
    let instructionCount: number
    ;[instructionCount, at] = compactU16(tx, at)
    for (let i = 0; i < instructionCount; i++) {
      const program = tx[at++]
      let count: number
      ;[count, at] = compactU16(tx, at)
      at += count
      ;[count, at] = compactU16(tx, at)
      if (
        program < keyCount &&
        sameBytes(key(program), COMPUTE_BUDGET_PROGRAM) &&
        count === 5 &&
        tx[at] === SET_COMPUTE_UNIT_LIMIT &&
        at + count <= tx.length
      )
        return at + 1
      at += count
    }
  } catch {
    // unreadable: leave it alone
  }
  return -1
}

// The transaction (base64) with its compute-unit limit raised by `headroom`, or unchanged.
export function withComputeHeadroom(txBase64: string, headroom = COMPUTE_HEADROOM): string {
  const tx = Buffer.from(txBase64, 'base64')
  const at = limitOffset(tx)
  if (at < 0) return txBase64
  tx.writeUInt32LE(Math.min(MAX_COMPUTE_UNITS, tx.readUInt32LE(at) + headroom), at)
  return tx.toString('base64')
}

// The compute-unit limit a transaction sets, or null.
export function computeUnitLimit(txBase64: string): number | null {
  const tx = Buffer.from(txBase64, 'base64')
  const at = limitOffset(tx)
  return at < 0 ? null : tx.readUInt32LE(at)
}
