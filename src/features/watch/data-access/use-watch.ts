import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/features/api/data-access/api-client'
import type { TokenDetail, TokenRisk, WalletToken } from '@/features/api/data-access/api-types'
import { useSession } from '@/features/session/data-access/use-session'

export function useWatchList() {
  const session = useSession()
  return useQuery({
    enabled: !!session,
    queryFn: () => api<{ tokens: TokenRisk[] }>('GET', '/v1/watch'),
    queryKey: ['watch'],
  })
}

export function useToken(mint: string) {
  const session = useSession()
  return useQuery({
    enabled: !!session && !!mint,
    queryFn: () => api<TokenDetail>('GET', `/v1/tokens/${mint}`),
    queryKey: ['token', mint],
    refetchInterval: 15_000,
  })
}

// The tokens the signed-in wallet holds (CoinGecko balances, cached a minute on the server).
export function useWalletTokens(enabled = true) {
  const session = useSession()
  return useQuery({
    enabled: !!session && enabled,
    queryFn: () => api<{ tokens: WalletToken[] }>('GET', '/v1/wallet/tokens'),
    queryKey: ['wallet-tokens'],
    staleTime: 60_000,
  })
}

export function useAddToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mint: string) => api<{ token: TokenRisk }>('POST', '/v1/watch/tokens', { mint }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['watch'] })
      void queryClient.invalidateQueries({ queryKey: ['wallet-tokens'] })
    },
  })
}

export function useRemoveToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mint: string) => api<{ ok: boolean }>('DELETE', `/v1/watch/tokens/${mint}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['watch'] })
      void queryClient.invalidateQueries({ queryKey: ['wallet-tokens'] })
    },
  })
}
