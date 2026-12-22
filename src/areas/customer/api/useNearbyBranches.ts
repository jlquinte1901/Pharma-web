import { useQuery } from '@tanstack/react-query'
import type { PublicBranch } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'

export type NearbyBranch = PublicBranch & { distance_km: number }

export function useNearbyBranches(
  center: { lat: number; lng: number },
  radiusKm: number,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['public-nearby', center.lat, center.lng, radiusKm],
    enabled,
    queryFn: async ({ signal }): Promise<NearbyBranch[]> => {
      const { data, error, response } = await api.GET('/v1/public/branches/nearby', {
        params: {
          query: { lat: center.lat, lng: center.lng, radius_km: radiusKm },
        },
        signal,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as NearbyBranch[]
    },
  })
}
