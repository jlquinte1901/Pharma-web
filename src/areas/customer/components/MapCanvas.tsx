import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { GeoJSONSource, Map as MapLibreMap, Marker, StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { MarkerState } from '@/areas/customer/model/discovery/format'
import { env } from '@/shared/lib/env'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'

export type MapMarker = {
  id: string
  lat: number
  lng: number
  state: MarkerState | 'branch' | 'origin'
  glyph: string
  /** Accessible description, e.g. "Demo Pharmacy: Available, recently confirmed". */
  label: string
  kind?: 'pharmacy' | 'branch' | 'origin'
}

type MapCanvasProps = {
  markers: MapMarker[]
  selectedId: string | null
  center: { lat: number; lng: number }
  /** Used to pick a sensible zoom when the search radius changes. */
  radiusKm?: number
  /** Minimum zoom when a marker is selected. */
  selectedZoom?: number
  /** Extra viewport padding used when focusing a marker (e.g. mobile bottom sheet). */
  selectedPadding?: { top?: number; right?: number; bottom: number; left?: number }
  /** Keeps the map centre inside the visible area beside the desktop overlay panel. */
  desktopLeftPadding?: number
  /** On mobile search, move attribution below the floating search card. */
  mobileAttributionTop?: boolean
  /** In-app route line as [lng, lat] pairs. */
  routeGeometry?: [number, number][] | null
  onSelectMarker?: (id: string) => void
  onSearchArea?: (center: { lat: number; lng: number }) => void
  /** Called whenever panning/zooming settles, with the map's current centre. */
  onViewCenterChange?: (center: { lat: number; lng: number }) => void
  ariaLabel?: string
  className?: string
}

/**
 * Zero-config fallback basemap. Used when VITE_MAP_STYLE_URL is empty so the
 * map is useful immediately (tiles, labels and panning work without a token).
 */
const FALLBACK_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': '#e8eef2' },
    },
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
}

function zoomForRadius(radiusKm: number): number {
  const zoom = 14.5 - Math.log2(Math.max(radiusKm, 1)) * 0.75

  return Math.min(14.5, Math.max(9.5, zoom))
}

function browserSupportsWebGl(): boolean {
  if (
    import.meta.env.MODE === 'test' ||
    typeof window === 'undefined' ||
    typeof WebGLRenderingContext === 'undefined'
  ) {
    return false
  }

  try {
    const canvas = document.createElement('canvas')

    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
  } catch {
    return false
  }
}

export default function MapCanvas({
  markers,
  selectedId,
  center,
  radiusKm = 5,
  selectedZoom = 14,
  selectedPadding,
  desktopLeftPadding = 0,
  mobileAttributionTop = false,
  routeGeometry = null,
  onSelectMarker,
  onSearchArea,
  onViewCenterChange,
  ariaLabel = 'Pharmacy map',
  className,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerElementsRef = useRef(
    new Map<string, { marker: Marker; element: HTMLButtonElement }>(),
  )
  const markerDataRef = useRef(markers)
  const hadRouteRef = useRef(false)
  const onSelectMarkerRef = useRef(onSelectMarker)
  const onSearchAreaRef = useRef(onSearchArea)
  const onViewCenterChangeRef = useRef(onViewCenterChange)
  const selectedIdRef = useRef(selectedId)
  const initialCenterRef = useRef(center)
  const initialRadiusRef = useRef(radiusKm)
  const desktopLeftPaddingRef = useRef(desktopLeftPadding)
  const lastRadiusRef = useRef(radiusKm)
  const styleUrl = env.mapStyleUrl

  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [viewCenter, setViewCenter] = useState(center)

  markerDataRef.current = markers
  onSelectMarkerRef.current = onSelectMarker
  onSearchAreaRef.current = onSearchArea
  onViewCenterChangeRef.current = onViewCenterChange
  selectedIdRef.current = selectedId

  useEffect(() => {
    if (!containerRef.current) {
      return
    }

    if (!browserSupportsWebGl()) {
      setLoadError(true)
      return
    }

    let cancelled = false
    let map: MapLibreMap | null = null
    const markerElements = markerElementsRef.current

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
          attributionControl: { compact: false },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        })

        map = created
        mapRef.current = created

        if (desktopLeftPaddingRef.current > 0 && window.innerWidth >= 1024) {
          created.setPadding({ left: desktopLeftPaddingRef.current })
        }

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
          const nextCenter = { lat: next.lat, lng: next.lng }
          setViewCenter(nextCenter)
          onViewCenterChangeRef.current?.(nextCenter)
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
      markerElements.forEach(({ marker }) => marker.remove())
      markerElements.clear()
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

      markerElementsRef.current.forEach(({ marker }) => marker.remove())
      markerElementsRef.current.clear()

      for (const item of markerDataRef.current) {
        if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) {
          continue
        }

        const element = document.createElement('button')
        const isSelected = item.id === selectedIdRef.current

        element.type = 'button'
        element.className = isSelected ? 'ps-map-marker is-selected' : 'ps-map-marker'
        element.dataset.availability = item.state
        element.dataset.kind = item.kind ?? 'pharmacy'
        element.dataset.markerId = item.id
        element.setAttribute('aria-label', item.label)
        element.setAttribute('aria-pressed', isSelected ? 'true' : 'false')
        element.textContent = item.glyph
        element.addEventListener('click', () => onSelectMarkerRef.current?.(item.id))

        const marker = new maplibre.Marker({ element, anchor: 'center' })
          .setLngLat([item.lng, item.lat])
          .addTo(mapRef.current)

        markerElementsRef.current.set(item.id, { marker, element })
      }
    }

    void syncMarkers()

    return () => {
      cancelled = true
    }
  }, [ready, markers])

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
    markerElementsRef.current.forEach(({ element }, markerId) => {
      const isSelected = markerId === selectedId
      element.classList.toggle('is-selected', isSelected)
      element.setAttribute('aria-pressed', isSelected ? 'true' : 'false')
    })

    const map = mapRef.current
    const selected = markerDataRef.current.find((marker) => marker.id === selectedId)

    if (ready && map && selected) {
      map.flyTo({
        center: [selected.lng, selected.lat],
        zoom: Math.max(map.getZoom(), selectedZoom),
        ...(selectedPadding ? { padding: selectedPadding } : {}),
        duration: 400,
      })
    }
  }, [selectedId, ready, selectedZoom, selectedPadding])

  useEffect(() => {
    const map = mapRef.current

    if (!ready || !map) {
      return
    }

    const source = map.getSource('ps-route') as GeoJSONSource | undefined
    const selected = markerDataRef.current.find((marker) => marker.id === selectedId)

    if (!routeGeometry || routeGeometry.length < 2) {
      if (source) {
        source.setData({ type: 'FeatureCollection', features: [] })
      }

      if (hadRouteRef.current) {
        hadRouteRef.current = false

        if (selected) {
          map.flyTo({
            center: [selected.lng, selected.lat],
            zoom: Math.max(map.getZoom(), selectedZoom),
            ...(selectedPadding ? { padding: selectedPadding } : {}),
            duration: 400,
          })
        }
      }

      return
    }

    hadRouteRef.current = true

    const data = {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: routeGeometry,
      },
    }

    if (source) {
      source.setData(data)
    } else {
      map.addSource('ps-route', { type: 'geojson', data })
      map.addLayer({
        id: 'ps-route-casing',
        type: 'line',
        source: 'ps-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': 9,
          'line-opacity': 0.9,
        },
      })
      map.addLayer({
        id: 'ps-route-line',
        type: 'line',
        source: 'ps-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#0f766e',
          'line-width': 5,
        },
      })
    }

    let minLng = routeGeometry[0][0]
    let maxLng = routeGeometry[0][0]
    let minLat = routeGeometry[0][1]
    let maxLat = routeGeometry[0][1]

    for (const [lng, lat] of routeGeometry) {
      minLng = Math.min(minLng, lng)
      maxLng = Math.max(maxLng, lng)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }

    const padding = selectedPadding
      ? {
          top: selectedPadding.top ?? 24,
          right: selectedPadding.right ?? 24,
          bottom: selectedPadding.bottom,
          left: selectedPadding.left ?? 24,
        }
      : desktopLeftPadding > 0 && window.innerWidth >= 1024
        ? { top: 24, right: 24, bottom: 24, left: desktopLeftPadding + 24 }
        : undefined

    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      {
        ...(padding ? { padding } : {}),
        maxZoom: 16,
        duration: 600,
      },
    )
  }, [ready, routeGeometry, selectedId, selectedZoom, selectedPadding, desktopLeftPadding])

  return (
    <div
      className={cn(
        'ps-map-shell relative h-full w-full overflow-hidden bg-[#e8eef2]',
        mobileAttributionTop && 'ps-map-attribution-top',
        className,
      )}
    >
      <div className="absolute inset-0">
        <div ref={containerRef} role="region" aria-label={ariaLabel} className="h-full w-full" />
      </div>

      {onSearchArea && !loadError ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--ps-sheet-height,36svh)+0.75rem)] z-10 flex justify-center px-2 lg:bottom-auto lg:top-4">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="pointer-events-auto h-10 rounded-full border border-slate-200 bg-white px-4 text-slate-800 shadow-lg hover:bg-white/95"
            onClick={() => onSearchAreaRef.current?.(viewCenter)}
          >
            <RefreshCw aria-hidden="true" />
            Search this area
          </Button>
        </div>
      ) : null}

      {!ready && !loadError ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm">
            Loading map…
          </span>
        </div>
      ) : null}

      {loadError ? (
        <div
          role="alert"
          className="pointer-events-none absolute inset-x-3 bottom-[calc(var(--ps-sheet-height,0px)+0.75rem)] z-10 rounded-xl bg-white/95 px-3 py-2 text-xs text-slate-600 shadow-lg lg:bottom-3"
        >
          The map could not be fully loaded. Result cards and buttons still work.
        </div>
      ) : null}
    </div>
  )
}
