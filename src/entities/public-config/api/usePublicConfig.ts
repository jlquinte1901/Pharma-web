import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'

export function usePublicConfig() {
  return useQuery({
    queryKey: ['public-config'],
    queryFn: async () => {
      const { data, error, response } = await api.GET('/v1/public/config', {})

      if (error) {
        throw new Error(`Public config request failed (${response.status}).`)
      }

      return data
    },
  })
}
