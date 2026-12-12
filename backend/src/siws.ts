// Sign-In with Solana verification. The app's wallet signs a SIWS message that
// contains a nonce we issued; we check the ed25519 signature and the message fields.
import { createPublicKey, verify } from 'node:crypto'
import { base58Decode } from './base58.ts'

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

export type SiwsFields = {
  domain: string
  address: string
  nonce?: string
  issuedAt?: string
  expirationTime?: string
  notBefore?: string
}

// Parses the text form of a SIWS message (CAIP-122 style).
export function parseSiwsMessage(text: string): SiwsFields {
  const lines = text.split('\n')
  const header = /^(.+) wants you to sign in with your Solana account:$/.exec(lines[0] ?? '')
  if (!header) throw new Error('Not a SIWS message')
  const address = (lines[1] ?? '').trim()
  const field = (name: string) =>
    lines
      .find((l) => l.startsWith(`${name}: `))
      ?.slice(name.length + 2)
      .trim()
  return {
    domain: header[1],
    address,
    nonce: field('Nonce'),
    issuedAt: field('Issued At'),
    expirationTime: field('Expiration Time'),
    notBefore: field('Not Before'),
  }
}

export function verifyEd25519(message: Uint8Array, signature: Uint8Array, address: string): boolean {
  const raw = base58Decode(address)
  if (raw.length !== 32 || signature.length !== 64) return false
  const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, raw]), format: 'der', type: 'spki' })
  return verify(null, message, key, signature)
}

export type SiwsCheck = { ok: true; fields: SiwsFields } | { ok: false; reason: string }

export function checkSiws(opts: {
  address: string
  signedMessage: Uint8Array
  signature: Uint8Array
  expectedDomain: string | readonly string[]
  now: Date
}): SiwsCheck {
  let fields: SiwsFields
  try {
    fields = parseSiwsMessage(Buffer.from(opts.signedMessage).toString('utf8'))
  } catch {
    return { ok: false, reason: 'Signed message is not a Sign-In with Solana message' }
  }
  if (fields.address !== opts.address) return { ok: false, reason: 'Address does not match the signed message' }
  const domains = typeof opts.expectedDomain === 'string' ? [opts.expectedDomain] : opts.expectedDomain
  if (!domains.includes(fields.domain)) return { ok: false, reason: 'Wrong sign-in domain' }
  if (!fields.nonce) return { ok: false, reason: 'Missing nonce' }
  const t = opts.now.getTime()
  if (fields.expirationTime && Date.parse(fields.expirationTime) < t)
    return { ok: false, reason: 'Sign-in message expired' }
  if (fields.notBefore && Date.parse(fields.notBefore) > t + 60_000)
    return { ok: false, reason: 'Sign-in message not yet valid' }
  if (!verifyEd25519(opts.signedMessage, opts.signature, opts.address)) return { ok: false, reason: 'Bad signature' }
  return { ok: true, fields }
}
