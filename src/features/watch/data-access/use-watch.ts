import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/features/api/data-access/api-client'
import type { TokenDetail, TokenPick, TokenRisk, WalletToken } from '@/features/api/data-access/api-types'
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

// Popular Solana meme coins (CoinGecko, refreshed hourly on the server).
export function usePopularTokens(enabled = true) {
  const session = useSession()
  return useQuery({
    enabled: !!session && enabled,
    queryFn: () => api<{ tokens: TokenPick[] }>('GET', '/v1/discover/popular'),
    queryKey: ['popular-tokens'],
    staleTime: 10 * 60_000,
  })
}

// Tokens matching a name or symbol. Pass the debounced text; under 2 characters it doesn't run.
export function useTokenSearch(query: string) {
  const session = useSession()
  const q = query.trim()
  return useQuery({
    enabled: !!session && q.length >= 2,
    placeholderData: (previous) => previous,
    queryFn: () => api<{ tokens: TokenPick[] }>('GET', `/v1/discover/search?q=${encodeURIComponent(q)}`),
    queryKey: ['token-search', q.toLowerCase()],
    staleTime: 60_000,
  })
}

const WATCH_STATE_KEYS = [['watch'], ['wallet-tokens'], ['popular-tokens'], ['token-search']]

export function useAddToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mint: string) => api<{ token: TokenRisk }>('POST', '/v1/watch/tokens', { mint }),
    onSuccess: () => {
      for (const queryKey of WATCH_STATE_KEYS) void queryClient.invalidateQueries({ queryKey })
    },
  })
}

export function useRemoveToken() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (mint: string) => api<{ ok: boolean }>('DELETE', `/v1/watch/tokens/${mint}`),
    onSuccess: () => {
      for (const queryKey of WATCH_STATE_KEYS) void queryClient.invalidateQueries({ queryKey })
    },
  })
}
