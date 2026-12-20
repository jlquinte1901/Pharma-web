import { useQuery } from '@tanstack/react-query'
import { shouldRetryPublicQuery } from '@/areas/customer/api/useMedicineSuggestions'
import type { BranchDetailResponse } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'

export function usePublicBranch(branchId: string, medicineId: string | null) {
  return useQuery({
    queryKey: queryKeys.publicBranch(branchId, medicineId),
    enabled: branchId.length > 0,
    staleTime: 30_000,
    retry: shouldRetryPublicQuery,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/v1/public/branches/{branch}', {
        params: {
          path: { branch: branchId },
          query: { medicine_id: medicineId || undefined },
        },
        signal,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as BranchDetailResponse
    },
  })
}
