import { useStore } from '@nanostores/react'
import { getBase58Encoder, getBase64Decoder, getBase64Encoder } from '@solana/kit'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { api, IDENTITY_DOMAIN, IDENTITY_URL } from '@/features/api/data-access/api-client'
import type { Session, TokenRisk } from '@/features/api/data-access/api-types'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { $session, setSession } from '@/features/session/data-access/session-store'
import { afterWalletReturn } from '@/features/wallet/util/after-wallet-return'

const SIGN_IN_VALID_MS = 5 * 60 * 1000

type Challenge = { nonce: string; message: string; domain: string }

// @wallet-ui/react-native-kit 4.4 turns MWA's base64 `signed_message` and `signature`
// into the bytes of that text (TextEncoder) instead of decoding them, and wallets
// differ in the text they send (Fake Wallet: padded base64). Try each reading and keep
// the first that makes sense, then hand the backend standard base64.
type Reading = { form: string; bytes: Uint8Array }

function readings(bytes: Uint8Array): Reading[] {
  const out: Reading[] = [{ bytes, form: 'raw' }]
  const text = String.fromCharCode(...bytes).replace(/\s+/g, '')
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(text)) {
    const std = text.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/')
    try {
      out.push({
        bytes: new Uint8Array(getBase64Encoder().encode(std + '='.repeat((4 - (std.length % 4)) % 4))),
        form: 'base64',
      })
    } catch {}
  }
  if (/^[1-9A-HJ-NP-Za-km-z]+$/.test(text)) {
    try {
      out.push({ bytes: new Uint8Array(getBase58Encoder().encode(text)), form: 'base58' })
    } catch {}
  }
  return out
}

// The SIWS header is ASCII, so char codes are enough (no TextDecoder needed).
const isSiwsMessage = (b: Uint8Array) =>
  String.fromCharCode(...b).includes(' wants you to sign in with your Solana account:')
const isSignature = (b: Uint8Array) => b.length === 64

export function signInFieldToBase64(bytes: Uint8Array, kind: 'message' | 'signature'): string {
  const ok = kind === 'message' ? isSiwsMessage : isSignature
  const match = readings(bytes).find((r) => ok(r.bytes))
  console.log(`[sign-in] ${kind}: ${match ? match.form : 'no reading matched'} (${bytes.length} bytes in)`)
  return getBase64Decoder().decode(match ? match.bytes : bytes)
}

export type ImportResult = { tokens: TokenRisk[]; skipped: number }

export function useSession() {
  return useStore($session)
}

export type SignInStage = 'challenge' | 'wallet' | 'verify' | 'import'
export type SignInResult = { session: Session; imported: ImportResult | null; importError: string | null }

// F1: one wallet prompt connects and signs a Sign-In with Solana message carrying the
// backend's nonce. The backend checks the signature and returns a session; then we
// import the wallet's tokens into the watch list.
export function useSignIn() {
  const { signIn } = useMobileWallet()
  const { cluster } = useAppCluster()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (onStage: (stage: SignInStage) => void): Promise<SignInResult> => {
      onStage('challenge')
      // Sign in for the identity's domain, so the wallet sees one origin (the server checks it's ours).
      const challenge = await api<Challenge>('POST', '/v1/auth/siws/challenge', { domain: IDENTITY_DOMAIN })
      const issuedAt = new Date()
      onStage('wallet')
      const result = await signIn({
        chainId: cluster.id,
        domain: challenge.domain,
        expirationTime: new Date(issuedAt.getTime() + SIGN_IN_VALID_MS).toISOString(),
        issuedAt: issuedAt.toISOString(),
        nonce: challenge.nonce,
        statement: challenge.message,
        uri: IDENTITY_URL,
        version: '1',
      })
      onStage('verify')
      const session = await afterWalletReturn(() =>
        api<Session>('POST', '/v1/auth/siws/verify', {
          address: result.account.address.toString(),
          signature: signInFieldToBase64(result.signature, 'signature'),
          signedMessage: signInFieldToBase64(result.signedMessage, 'message'),
        }),
      )
      // Import before storing the session, so the watch list opens already filled.
      onStage('import')
      let imported: ImportResult | null = null
      let importError: string | null = null
      try {
        imported = await api<ImportResult>('POST', '/v1/watch', { wallet: session.address }, { token: session.session })
      } catch (e) {
        importError = e instanceof Error ? e.message : String(e)
      }
      queryClient.clear()
      if (imported) queryClient.setQueryData(['watch'], { tokens: imported.tokens })
      setSession(session)
      return { importError, imported, session }
    },
  })
}

// Imports the signed-in wallet's holdings (top 50 by value) into the watch list.
export function useImportWallet() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const session = $session.get()
      if (!session) throw new Error('Sign in first')
      return await api<ImportResult>('POST', '/v1/watch', { wallet: session.address })
    },
    onSuccess: (res) => {
      queryClient.setQueryData(['watch'], { tokens: res.tokens })
    },
  })
}

export function useSignOut() {
  const { disconnect } = useMobileWallet()
  const queryClient = useQueryClient()
  return async () => {
    setSession(null)
    queryClient.clear()
    await disconnect().catch(() => undefined)
  }
}
