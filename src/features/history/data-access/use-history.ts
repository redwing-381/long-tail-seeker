import { useQuery } from '@tanstack/react-query'

import { api } from '@/features/api/data-access/api-client'
import type { ExitRecord } from '@/features/api/data-access/api-types'
import { useSession } from '@/features/session/data-access/use-session'

// Sales made through Exit Alarm from the signed-in wallet, newest first.
export function useExits() {
  const session = useSession()
  return useQuery({
    enabled: !!session,
    queryFn: () => api<{ exits: ExitRecord[] }>('GET', '/v1/exits'),
    queryKey: ['exits'],
  })
}
