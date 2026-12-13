// Confirms a sale the wallet signed and sent itself (MWA sign_and_send_transactions).
// The wallet broadcasts the transaction, so the app only hands us its signature: we wait for
// it on-chain, check it's this wallet's sale of this token, and read the real amounts from it.

const WSOL = 'So11111111111111111111111111111111111111112'
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/

export const rpcUrl = () => process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com'

export type ConfirmResult = {
  status: 'Success' | 'Failed' | 'Pending'
  signature: string
  error: string | null
  inAmount: string | null
  outAmount: string | null
}

export class ConfirmError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const isSignature = (s: string) => SIGNATURE.test(s)

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(), {
    body: JSON.stringify({ id: 1, jsonrpc: '2.0', method, params }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
  const body = (await res.json().catch(() => ({}))) as { result?: T; error?: { message?: string } }
  if (!res.ok || body.error) throw new Error(`Solana RPC ${method}: ${body.error?.message ?? res.status}`)
  return body.result as T
}

type TokenBalance = { owner?: string; mint: string; uiTokenAmount: { amount: string } }
type ParsedTx = {
  meta: {
    err: unknown
    fee: number
    preBalances: number[]
    postBalances: number[]
    preTokenBalances?: TokenBalance[]
    postTokenBalances?: TokenBalance[]
  } | null
  transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } }
}

const tokenTotal = (list: TokenBalance[] | undefined, owner: string, mint: string) =>
  (list ?? [])
    .filter((b) => b.owner === owner && b.mint === mint)
    .reduce((sum, b) => sum + BigInt(b.uiTokenAmount.amount), 0n)

// What the wallet actually sold and received, from the landed transaction.
export function saleAmounts(tx: ParsedTx, owner: string, mint: string, outMint: string) {
  const meta = tx.meta!
  const sold = tokenTotal(meta.preTokenBalances, owner, mint) - tokenTotal(meta.postTokenBalances, owner, mint)
  let received = tokenTotal(meta.postTokenBalances, owner, outMint) - tokenTotal(meta.preTokenBalances, owner, outMint)
  if (outMint === WSOL) {
    // Selling for SOL unwraps into the wallet itself; add back the fee the wallet paid.
    const i = tx.transaction.message.accountKeys.findIndex((k) => k.pubkey === owner)
    if (i >= 0) received += BigInt(meta.postBalances[i] - meta.preBalances[i] + (i === 0 ? meta.fee : 0))
  }
  return { inAmount: sold > 0n ? sold.toString() : null, outAmount: received > 0n ? received.toString() : null }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function confirmSale(opts: {
  signature: string
  owner: string
  mint: string
  outMint: string
  timeoutMs?: number
  pollMs?: number
}): Promise<ConfirmResult> {
  const { signature, owner, mint, outMint } = opts
  const deadline = Date.now() + (opts.timeoutMs ?? 45_000)
  const pending: ConfirmResult = { error: null, inAmount: null, outAmount: null, signature, status: 'Pending' }
  for (;;) {
    const st = await rpc<{ value: ({ err: unknown; confirmationStatus?: string } | null)[] }>('getSignatureStatuses', [
      [signature],
      { searchTransactionHistory: true },
    ]).catch(() => null)
    const s = st?.value[0]
    if (s?.err) return { ...pending, error: 'The sale failed on-chain', status: 'Failed' }
    if (s && (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized')) {
      const tx = await rpc<ParsedTx | null>('getTransaction', [
        signature,
        { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 },
      ]).catch(() => null)
      if (tx?.meta) {
        const payer = tx.transaction.message.accountKeys[0]
        if (payer?.pubkey !== owner || !payer.signer)
          throw new ConfirmError(403, 'This transaction was not sent by your wallet')
        const amounts = saleAmounts(tx, owner, mint, outMint)
        if (!amounts.inAmount) throw new ConfirmError(400, "This transaction didn't sell the token you quoted")
        return { ...pending, ...amounts, status: 'Success' }
      }
    }
    if (Date.now() >= deadline) return pending
    await sleep(opts.pollMs ?? 1500)
  }
}
