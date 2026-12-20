import { useMutation } from '@tanstack/react-query'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'

export function useGeocode() {
  return useMutation({
    mutationFn: async (query: string): Promise<GeocodeResult[]> => {
      const { data, error, response } = await api.GET('/v1/public/geocode', {
        params: { query: { q: query, limit: 5 } },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data.map((item) => ({
        label: item.label,
        lat: item.lat,
        lng: item.lng,
        type: item.type,
        place_id: item.place_id,
      }))
    },
  })
}
