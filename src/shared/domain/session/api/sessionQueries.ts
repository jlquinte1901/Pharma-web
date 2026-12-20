import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Me } from '@/shared/domain/session/model/types'

export const meQueryKey = queryKeys.me

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async (): Promise<Me | null> => {
      const { data, error, response } = await api.GET('/v1/auth/me', {})

      if (response.status === 401) {
        return null
      }

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Me
    },
    retry: false,
    staleTime: 60_000,
  })
}
