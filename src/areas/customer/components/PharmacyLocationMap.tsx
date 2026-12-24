import { useMemo } from 'react'
import MapCanvas, { type MapMarker } from '@/areas/customer/components/MapCanvas'
import type { PublicBranch } from '@/areas/customer/model/discovery/types'

type PharmacyLocationMapProps = {
  branch: Pick<PublicBranch, 'id' | 'name' | 'location'> | null
  center: { lat: number; lng: number }
  origin?: { lat: number; lng: number } | null
  routeGeometry?: [number, number][] | null
}

/**
 * Detail-page map. Lazy-loaded so the MapLibre chunk stays out of the initial
 * customer bundle, just like the search map.
 */
export default function PharmacyLocationMap({
  branch,
  center,
  origin = null,
  routeGeometry = null,
}: PharmacyLocationMapProps) {
  // Keep the detail pin above the mobile bottom sheet instead of centring it
  // behind the sheet. Desktop uses the normal map viewport centre.
  const selectedPadding = useMemo(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 1024) {
      return undefined
    }

    return { top: 0, right: 0, bottom: Math.round(window.innerHeight * 0.66), left: 0 }
  }, [])

  const markers = useMemo<MapMarker[]>(() => {
    const location = branch?.location

    if (
      !branch ||
      !location ||
      location.lat === null ||
      location.lng === null ||
      !Number.isFinite(location.lat) ||
      !Number.isFinite(location.lng)
    ) {
      return []
    }

    const next: MapMarker[] = [
      {
        id: branch.id,
        lat: location.lat,
        lng: location.lng,
        state: 'branch',
        glyph: '✚',
        label: `${branch.name} location`,
        kind: 'branch',
      },
    ]

    if (origin) {
      next.push({
        id: 'directions-origin',
        lat: origin.lat,
        lng: origin.lng,
        state: 'origin',
        glyph: '●',
        label: 'Your starting point',
        kind: 'origin',
      })
    }

    return next
  }, [branch, origin])

  return (
    <MapCanvas
      markers={markers}
      selectedId={branch?.id ?? null}
      center={center}
      radiusKm={2}
      selectedZoom={15}
      selectedPadding={selectedPadding}
      desktopLeftPadding={424}
      routeGeometry={routeGeometry}
      ariaLabel={`Map showing ${branch?.name ?? 'pharmacy'} location`}
    />
  )
}
