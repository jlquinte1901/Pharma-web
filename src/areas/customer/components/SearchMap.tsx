import { useMemo } from 'react'
import MapCanvas, { type MapMarker } from '@/areas/customer/components/MapCanvas'
import { markerAriaLabel, markerGlyph, markerState } from '@/areas/customer/model/discovery/format'
import type { SearchResult } from '@/areas/customer/model/discovery/types'

type SearchMapProps = {
  items: SearchResult[]
  selectedBranchId: string | null
  center: { lat: number; lng: number }
  radiusKm: number
  onSelectBranch: (branchId: string) => void
  onSearchArea: (center: { lat: number; lng: number }) => void
  onViewCenterChange?: (center: { lat: number; lng: number }) => void
}

export default function SearchMap({
  items,
  selectedBranchId,
  center,
  radiusKm,
  onSelectBranch,
  onSearchArea,
  onViewCenterChange,
}: SearchMapProps) {
  const markers = useMemo<MapMarker[]>(() => {
    const next: MapMarker[] = []

    for (const item of items) {
      const location = item.branch.location

      if (
        !location ||
        location.lat === null ||
        location.lng === null ||
        !Number.isFinite(location.lat) ||
        !Number.isFinite(location.lng)
      ) {
        continue
      }

      const state = markerState(item)

      next.push({
        id: item.branch.id,
        lat: location.lat,
        lng: location.lng,
        state,
        glyph: markerGlyph(state),
        label: `${item.branch.name}: ${markerAriaLabel(state)}`,
        kind: 'pharmacy',
      })
    }

    return next
  }, [items])

  return (
    <MapCanvas
      markers={markers}
      selectedId={selectedBranchId}
      center={center}
      radiusKm={radiusKm}
      selectedZoom={14.5}
      desktopLeftPadding={424}
      mobileAttributionTop
      onSelectMarker={onSelectBranch}
      onSearchArea={onSearchArea}
      onViewCenterChange={onViewCenterChange}
      ariaLabel="Pharmacy map"
    />
  )
}
