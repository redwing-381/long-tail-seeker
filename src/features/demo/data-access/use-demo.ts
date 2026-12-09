import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/features/api/data-access/api-client'
import type { ReplayRun, Scenario } from '@/features/api/data-access/api-types'

export function useScenarios() {
  return useQuery({
    queryFn: () => api<{ scenarios: Scenario[] }>('GET', '/v1/demo/scenarios'),
    queryKey: ['scenarios'],
    staleTime: 5 * 60 * 1000,
  })
}

export function useStartReplay() {
  return useMutation({
    mutationFn: (scenarioId: string) => api<{ runId: string }>('POST', '/v1/demo/replay', { scenarioId }),
  })
}

// Polls a replay run every second until it finishes.
export function useReplayRun(runId: string | null) {
  const queryClient = useQueryClient()
  return useQuery({
    enabled: !!runId,
    queryFn: async () => {
      const run = await api<ReplayRun>('GET', `/v1/demo/runs/${runId}`)
      if (run.incidents.length) void queryClient.invalidateQueries({ queryKey: ['alerts'] })
      return run
    },
    queryKey: ['replay-run', runId],
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'done' || status === 'failed' ? false : 1000
    },
  })
}
