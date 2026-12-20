import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { markerAriaLabel, markerGlyph, markerState } from '@/areas/customer/model/discovery/format'
import type { SearchResult } from '@/areas/customer/model/discovery/types'
import { env } from '@/shared/lib/env'
import { Button } from '@/shared/ui/button'

type SearchMapProps = {
  items: SearchResult[]
  selectedBranchId: string | null
  center: { lat: number; lng: number }
  radiusKm: number
  onSelectBranch: (branchId: string) => void
  onSearchArea: (center: { lat: number; lng: number }) => void
}

const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#f1f5f9' },
    },
  ],
}

function zoomForRadius(radiusKm: number): number {
  const zoom = 14 - Math.log2(Math.max(radiusKm, 1)) * 0.9

  return Math.min(14.5, Math.max(9, zoom))
}

export default function SearchMap({
  items,
  selectedBranchId,
  center,
  radiusKm,
  onSelectBranch,
  onSearchArea,
}: SearchMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Map<string, { marker: Marker; element: HTMLButtonElement }>>(new Map())
  const onSelectBranchRef = useRef(onSelectBranch)
  const onSearchAreaRef = useRef(onSearchArea)
  const selectedBranchIdRef = useRef(selectedBranchId)
  const initialCenterRef = useRef(center)
  const initialRadiusRef = useRef(radiusKm)
  const lastRadiusRef = useRef(radiusKm)
  const styleUrl = env.mapStyleUrl

  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [viewCenter, setViewCenter] = useState(center)

  onSelectBranchRef.current = onSelectBranch
  onSearchAreaRef.current = onSearchArea
  selectedBranchIdRef.current = selectedBranchId

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    let cancelled = false
    let map: MapLibreMap | null = null
    const markers = markersRef.current

    async function initMap() {
      try {
        const maplibre = await import('maplibre-gl')

        if (cancelled || !containerRef.current) {
          return
        }

        const initialCenter = initialCenterRef.current
        const created = new maplibre.Map({
          container: containerRef.current,
          style: styleUrl ?? FALLBACK_STYLE,
          center: [initialCenter.lng, initialCenter.lat],
          zoom: zoomForRadius(initialRadiusRef.current),
          attributionControl: styleUrl ? {} : false,
        })

        map = created
        mapRef.current = created

        created.on('load', () => {
          if (!cancelled) {
            setReady(true)
          }
        })

        created.on('error', () => {
          if (!cancelled) {
            setLoadError(true)
          }
        })

        created.on('moveend', () => {
          const next = created.getCenter()
          setViewCenter({ lat: next.lat, lng: next.lng })
        })
      } catch {
        if (!cancelled) {
          setLoadError(true)
        }
      }
    }

    void initMap()

    return () => {
      cancelled = true
      markers.forEach(({ marker }) => marker.remove())
      markers.clear()
      map?.remove()
      mapRef.current = null
    }
  }, [styleUrl])

  useEffect(() => {
    if (!ready) {
      return
    }

    let cancelled = false

    async function syncMarkers() {
      const maplibre = await import('maplibre-gl')

      if (cancelled || !mapRef.current) {
        return
      }

      markersRef.current.forEach(({ marker }) => marker.remove())
      markersRef.current.clear()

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
        const element = document.createElement('button')
        const isSelected = item.branch.id === selectedBranchIdRef.current

        element.type = 'button'
        element.className = isSelected ? 'ps-map-marker is-selected' : 'ps-map-marker'
        element.dataset.availability = state
        element.dataset.branchId = item.branch.id
        element.setAttribute('aria-label', `${item.branch.name}: ${markerAriaLabel(state)}`)
        element.setAttribute('aria-pressed', isSelected ? 'true' : 'false')
        element.textContent = markerGlyph(state)
        element.addEventListener('click', () => onSelectBranchRef.current(item.branch.id))

        const marker = new maplibre.Marker({ element, anchor: 'center' })
          .setLngLat([location.lng, location.lat])
          .addTo(mapRef.current)

        markersRef.current.set(item.branch.id, { marker, element })
      }
    }

    void syncMarkers()

    return () => {
      cancelled = true
    }
  }, [ready, items])

  useEffect(() => {
    const map = mapRef.current

    if (!ready || !map) {
      return
    }

    const radiusChanged = lastRadiusRef.current !== radiusKm
    lastRadiusRef.current = radiusKm

    map.flyTo({
      center: [center.lng, center.lat],
      ...(radiusChanged ? { zoom: zoomForRadius(radiusKm) } : {}),
      duration: 450,
    })
  }, [ready, center.lat, center.lng, radiusKm])

  useEffect(() => {
    markersRef.current.forEach(({ element }, branchId) => {
      const isSelected = branchId === selectedBranchId
      element.classList.toggle('is-selected', isSelected)
      element.setAttribute('aria-pressed', isSelected ? 'true' : 'false')
    })

    const map = mapRef.current
    const selected = items.find((item) => item.branch.id === selectedBranchId)
    const location = selected?.branch.location

    if (ready && map && location && location.lat !== null && location.lng !== null) {
      map.flyTo({
        center: [location.lng, location.lat],
        zoom: Math.max(map.getZoom(), 13.5),
        duration: 400,
      })
    }
  }, [selectedBranchId, ready, items])

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-xl border bg-muted sm:h-80 lg:h-[30rem]">
      <div
        ref={containerRef}
        role="region"
        aria-label="Pharmacy map"
        className="absolute inset-0"
      />

      <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-center px-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="pointer-events-auto shadow-md"
          onClick={() => onSearchAreaRef.current(viewCenter)}
        >
          <RefreshCw aria-hidden="true" />
          Search this area
        </Button>
      </div>

      {!ready && !loadError ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
          Loading map…
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="absolute inset-x-2 bottom-2 rounded-md bg-background/95 px-3 py-2 text-xs text-muted-foreground shadow"
        >
          The map could not be fully loaded. Marker buttons and the result list still work.
        </div>
      ) : null}

      {!styleUrl && !loadError ? (
        <div className="pointer-events-none absolute inset-x-2 bottom-2 rounded-md bg-background/95 px-2.5 py-1.5 text-[11px] text-muted-foreground shadow">
          Map tiles are not configured (<code>VITE_MAP_STYLE_URL</code>). Markers show approximate
          positions; drag and use “Search this area” to move the search point.
        </div>
      ) : null}
    </div>
  )
}
