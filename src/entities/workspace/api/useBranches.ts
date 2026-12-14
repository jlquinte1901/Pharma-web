import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import type { Branch } from '@/entities/session/model/types'

export function branchesQueryKey(organizationId: string) {
  return ['organizations', organizationId, 'branches'] as const
}

export function useBranches(organizationId: string | undefined) {
  return useQuery({
    queryKey: branchesQueryKey(organizationId ?? 'none'),
    enabled: Boolean(organizationId),
    queryFn: async (): Promise<Branch[]> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches',
        {
          params: {
            path: { organization: organizationId as string },
            query: { per_page: 100 },
          },
        },
      )

      if (error || !data) {
        throw new Error(`Unable to load branches (${response.status}).`)
      }

      return data.data as unknown as Branch[]
    },
    staleTime: 30_000,
  })
}
