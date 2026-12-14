import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import type { Me } from '@/entities/session/model/types'

export const meQueryKey = ['me'] as const

export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: async (): Promise<Me | null> => {
      const { data, error, response } = await api.GET('/v1/auth/me', {})

      if (response.status === 401) {
        return null
      }

      if (error || !data) {
        throw new Error(`Unable to load the current session (${response.status}).`)
      }

      return data.data as unknown as Me
    },
    retry: false,
    staleTime: 60_000,
  })
}
