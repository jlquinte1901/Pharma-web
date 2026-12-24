import { useQuery } from '@tanstack/react-query'
import {
  parseOsrmRoute,
  type DirectionsRoute,
  type TravelMode,
} from '@/areas/customer/model/discovery/directions'

type LatLng = { lat: number; lng: number }

type UseDirectionsOptions = {
  origin: LatLng | null
  destination: LatLng | null
  destinationName: string
  mode: TravelMode
  enabled: boolean
}

async function fetchDirections(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
  destinationName: string,
  signal: AbortSignal,
): Promise<DirectionsRoute> {
  const profile = mode === 'driving' ? 'driving' : 'foot'
  const coordinates = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`
  const params = new URLSearchParams({
    overview: 'full',
    geometries: 'geojson',
    steps: 'true',
  })
  const response = await fetch(
    `https://router.project-osrm.org/route/v1/${profile}/${coordinates}?${params.toString()}`,
    { headers: { Accept: 'application/json' }, signal },
  )

  if (!response.ok) {
    throw new Error(`Directions are unavailable right now (status ${response.status}).`)
  }

  return parseOsrmRoute(await response.json(), destinationName)
}

/**
 * In-app directions from the customer's remembered search point to a pharmacy,
 * using the public OSRM router (OpenStreetMap data). No Google Maps hand-off.
 */
export function useDirections({
  origin,
  destination,
  destinationName,
  mode,
  enabled,
}: UseDirectionsOptions) {
  return useQuery({
    queryKey: [
      'customer-directions',
      mode,
      origin?.lat ?? null,
      origin?.lng ?? null,
      destination?.lat ?? null,
      destination?.lng ?? null,
    ],
    enabled: enabled && origin !== null && destination !== null,
    staleTime: 5 * 60_000,
    retry: 1,
    queryFn: async ({ signal }) => {
      if (!origin || !destination) {
        throw new Error('A starting point and destination are required.')
      }

      return fetchDirections(origin, destination, mode, destinationName, signal)
    },
  })
}
