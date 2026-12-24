import { useMutation } from '@tanstack/react-query'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'

type NominatimResult = {
  place_id: number
  lat: string
  lon: string
  display_name: string
  type?: string
  addresstype?: string
}

/**
 * Zero-config area search fallback when the API's geocoder is not configured
 * (for example, MAPBOX_ACCESS_TOKEN is empty). Uses the public OpenStreetMap
 * Nominatim endpoint with a small result limit.
 */
async function geocodeWithOpenStreetMap(query: string): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    limit: '5',
    countrycodes: 'ph',
    'accept-language': 'en',
    q: query,
  })
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new Error(`Area search fallback failed with status ${response.status}.`)
  }

  const payload = (await response.json()) as unknown

  if (!Array.isArray(payload)) {
    return []
  }

  return (payload as NominatimResult[])
    .map((item) => ({
      label: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
      type: item.addresstype ?? item.type ?? null,
      place_id: String(item.place_id),
    }))
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
}

export function useGeocode() {
  return useMutation({
    mutationFn: async (query: string): Promise<GeocodeResult[]> => {
      const { data, error, response } = await api.GET('/v1/public/geocode', {
        params: { query: { q: query, limit: 5 } },
      })

      if (error || !data) {
        const apiError = toApiError(error, response)

        if (apiError.status === 503 || apiError.code === 'geocoding_unavailable') {
          try {
            return await geocodeWithOpenStreetMap(query)
          } catch {
            throw apiError
          }
        }

        throw apiError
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
