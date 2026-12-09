import { useInfiniteQuery } from '@tanstack/react-query'

import { api } from '@/features/api/data-access/api-client'
import type { Alert } from '@/features/api/data-access/api-types'
import { useSession } from '@/features/session/data-access/use-session'

type AlertsPage = { alerts: Alert[]; next: string | null }

// F2 failure path: alerts whose push failed still show up here.
export function useAlerts() {
  const session = useSession()
  return useInfiniteQuery({
    enabled: !!session,
    getNextPageParam: (last: AlertsPage) => last.next,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => api<AlertsPage>('GET', `/v1/alerts${pageParam ? `?cursor=${pageParam}` : ''}`),
    queryKey: ['alerts'],
    refetchInterval: 30_000,
  })
}
