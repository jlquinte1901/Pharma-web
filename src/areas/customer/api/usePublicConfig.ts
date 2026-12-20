import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'

export function usePublicConfig() {
  return useQuery({
    queryKey: queryKeys.publicConfig,
    queryFn: async () => {
      const { data, error, response } = await api.GET('/v1/public/config', {})

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data
    },
  })
}
