import { address, getBase64Decoder, getBase64Encoder, getTransactionDecoder, getTransactionEncoder } from '@solana/kit'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { api } from '@/features/api/data-access/api-client'
import type { ExitExecuteResult, ExitQuote } from '@/features/api/data-access/api-types'
import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'
import { afterWalletReturn } from '@/features/wallet/util/after-wallet-return'

export const OUT_MINTS = {
  SOL: 'So11111111111111111111111111111111111111112',
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
} as const
export type OutSymbol = keyof typeof OUT_MINTS
export const OUT_DECIMALS: Record<OutSymbol, number> = { SOL: 9, USDC: 6 }

export type TokenBalance = { raw: string; decimals: number }

// The exit swaps on mainnet, so the balance is read from mainnet whatever cluster the
// wallet tab points at. Works for SPL Token and Token-2022 accounts.
export function useMainnetTokenBalance(owner: string | undefined, mint: string) {
  return useQuery({
    enabled: !!owner && !!mint,
    queryFn: async (): Promise<TokenBalance> => {
      const { value } = await mainnetRpc
        .getTokenAccountsByOwner(address(owner!), { mint: address(mint) }, { encoding: 'jsonParsed' })
        .send()
      let raw = 0n
      let decimals = 0
      for (const acc of value) {
        const amount = acc.account.data.parsed.info.tokenAmount
        raw += BigInt(amount.amount)
        decimals = amount.decimals
      }
      return { decimals, raw: raw.toString() }
    },
    queryKey: ['mainnet-balance', owner, mint],
  })
}

export function useExitQuote() {
  return useMutation({
    // decimals lets the server show the amount sold in the history.
    mutationFn: (input: { mint: string; amount: string; outMint: string; decimals: number }) =>
      api<{ quote: ExitQuote; swapTx: string }>('POST', '/v1/exit/quote', input),
  })
}

// Rule 2: the user has seen the quote; the wallet shows the transaction and the user
// approves it there. Only the signed transaction goes back to the backend to submit.
export function useExitSwap() {
  const { signTransactions } = useMobileWallet()
  const queryClient = useQueryClient()
  return useMutation({
    // A landed sale changes the history, the balances and the held values.
    onSuccess: () => {
      for (const key of ['exits', 'watch', 'wallet-tokens', 'mainnet-balance'])
        void queryClient.invalidateQueries({ queryKey: [key] })
    },
    mutationFn: async ({ requestId, swapTx }: { requestId: string; swapTx: string }) => {
      const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(swapTx))
      const signed = await signTransactions(transaction)
      const signedTransaction = getBase64Decoder().decode(getTransactionEncoder().encode(signed))
      // Same signed transaction on a retry, so it can't be sent twice as two swaps.
      return await afterWalletReturn(() =>
        api<ExitExecuteResult>('POST', '/v1/exit/execute', { requestId, signedTransaction }),
      )
    },
  })
}
