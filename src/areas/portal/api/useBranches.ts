import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Branch } from '@/shared/domain/session/model/types'

export function useBranches(organizationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.branches(organizationId ?? 'none'),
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
        throw toApiError(error, response)
      }

      return data.data as unknown as Branch[]
    },
    staleTime: 30_000,
  })
}
