import { useQuery } from '@tanstack/react-query'
import { shouldRetryPublicQuery } from '@/areas/customer/api/useMedicineSuggestions'
import type { PublicSearchQuery, SearchResponse } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'

export function usePublicSearch(params: PublicSearchQuery, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.publicSearch(params),
    enabled,
    staleTime: 30_000,
    retry: shouldRetryPublicQuery,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/v1/public/search', {
        params: {
          query: {
            q: params.q,
            strength: params.strength ?? undefined,
            dosage_form: params.dosage_form ?? undefined,
            lat: params.lat ?? undefined,
            lng: params.lng ?? undefined,
            area: params.area ?? undefined,
            radius_km: params.radius_km,
            page: params.page,
            per_page: params.per_page,
          },
        },
        signal,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as SearchResponse
    },
  })
}
