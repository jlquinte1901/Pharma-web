import { useMutation } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import type { GeocodeResult } from '@/areas/portal/model/inventory/types'

export function useGeocode() {
  return useMutation({
    mutationFn: async (query: string): Promise<GeocodeResult[]> => {
      const { data, error, response } = await api.GET('/v1/public/geocode', {
        params: { query: { q: query, limit: 5 } },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as GeocodeResult[]
    },
  })
}
