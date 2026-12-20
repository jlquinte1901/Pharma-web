import { useEffect, useRef, useState } from 'react'
import { Crosshair, LocateFixed, MapPin, Search } from 'lucide-react'
import type { Map as MapLibreMap, Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useGeocode } from '@/areas/portal/api/useGeocode'
import type { LocationSource } from '@/areas/portal/model/branch/types'
import { apiErrorMessage } from '@/shared/api/errors'
import { env } from '@/shared/lib/env'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export type LocationValue = {
  latitude: number | null
  longitude: number | null
  source: LocationSource | null
}

type LocationPickerProps = {
  value: LocationValue
  onChange: (next: LocationValue) => void
  verificationStatus?: 'declared' | 'verified'
  disabled?: boolean
}

const DEFAULT_CENTER: [number, number] = [124.6472, 8.4851]

export function LocationPicker({
  value,
  onChange,
  verificationStatus = 'declared',
  disabled = false,
}: LocationPickerProps) {
  const [addressQuery, setAddressQuery] = useState('')
  const [locationError, setLocationError] = useState<string | null>(null)
  const geocode = useGeocode()
  const mapContainer = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markerRef = useRef<Marker | null>(null)
  const onChangeRef = useRef(onChange)
  const valueRef = useRef(value)
  const styleUrl = env.mapStyleUrl

  onChangeRef.current = onChange
  valueRef.current = value

  useEffect(() => {
    if (!styleUrl || !mapContainer.current) {
      return
    }

    let cancelled = false

    async function initMap() {
      const maplibre = await import('maplibre-gl')

      if (cancelled || !mapContainer.current) {
        return
      }

      const current = valueRef.current
      const map = new maplibre.Map({
        container: mapContainer.current,
        style: styleUrl,
        center:
          current.longitude !== null && current.latitude !== null
            ? [current.longitude, current.latitude]
            : DEFAULT_CENTER,
        zoom: 13,
      })

      map.addControl(new maplibre.NavigationControl(), 'top-right')
      mapRef.current = map

      function setPoint(lng: number, lat: number, source: LocationSource) {
        onChangeRef.current({ latitude: lat, longitude: lng, source })
      }

      map.on('click', (event) => {
        setPoint(event.lngLat.lng, event.lngLat.lat, 'pin_adjusted')
      })

      map.on('load', () => {
        const latest = valueRef.current

        if (latest.latitude !== null && latest.longitude !== null) {
          const marker = new maplibre.Marker({ draggable: true, color: '#0f766e' })
            .setLngLat([latest.longitude, latest.latitude])
            .addTo(map)

          marker.on('dragend', () => {
            const position = marker.getLngLat()
            setPoint(position.lng, position.lat, 'pin_adjusted')
          })

          markerRef.current = marker
        }
      })
    }

    void initMap()

    return () => {
      cancelled = true
      markerRef.current?.remove()
      markerRef.current = null
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [styleUrl])

  useEffect(() => {
    const map = mapRef.current

    if (!map || value.latitude === null || value.longitude === null) {
      return
    }

    if (!markerRef.current) {
      void import('maplibre-gl').then((maplibre) => {
        if (
          !mapRef.current ||
          markerRef.current ||
          value.latitude === null ||
          value.longitude === null
        ) {
          return
        }

        const marker = new maplibre.Marker({ draggable: true, color: '#0f766e' })
          .setLngLat([value.longitude, value.latitude])
          .addTo(mapRef.current)

        marker.on('dragend', () => {
          const position = marker.getLngLat()
          onChangeRef.current({
            latitude: position.lat,
            longitude: position.lng,
            source: 'pin_adjusted',
          })
        })

        markerRef.current = marker
      })
    } else {
      markerRef.current.setLngLat([value.longitude, value.latitude])
    }
  }, [value.latitude, value.longitude])

  async function onSearchAddress() {
    setLocationError(null)

    try {
      const results = await geocode.mutateAsync(addressQuery)
      const first = results[0]

      if (!first) {
        setLocationError('No matching address was found.')
        return
      }

      onChange({ latitude: first.lat, longitude: first.lng, source: 'geocoded' })
      mapRef.current?.flyTo({ center: [first.lng, first.lat], zoom: 15 })
    } catch (caught) {
      setLocationError(apiErrorMessage(caught))
    }
  }

  function useDeviceLocation() {
    setLocationError(null)

    if (!('geolocation' in navigator)) {
      setLocationError('This browser does not support device location.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        onChange({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          source: 'gps',
        })
        mapRef.current?.flyTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 16,
        })
      },
      (error) => {
        setLocationError(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was denied. Enter a pin manually instead.'
            : 'Unable to read your current location. Enter a pin manually instead.',
        )
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  const hasPoint = value.latitude !== null && value.longitude !== null

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Branch location</p>
          <p className="text-xs text-muted-foreground">
            Location declared by you. It stays “Declared” until an admin verifies it.
          </p>
        </div>
        <span
          className={
            verificationStatus === 'verified'
              ? 'rounded-full bg-status-in-stock/10 px-2.5 py-1 text-xs font-medium text-status-in-stock'
              : 'rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground'
          }
        >
          {verificationStatus === 'verified' ? 'Verified' : 'Declared'}
        </span>
      </div>

      {locationError ? (
        <Alert variant="destructive">
          <AlertDescription>{locationError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <Label htmlFor="location-address-search">Search address</Label>
          <Input
            id="location-address-search"
            placeholder="e.g. Divisoria, Cagayan de Oro"
            value={addressQuery}
            disabled={disabled || geocode.isPending}
            onChange={(event) => setAddressQuery(event.target.value)}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || geocode.isPending || addressQuery.trim().length < 2}
          onClick={() => void onSearchAddress()}
        >
          <Search aria-hidden="true" />
          {geocode.isPending ? 'Searching…' : 'Search'}
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={useDeviceLocation}>
          <LocateFixed aria-hidden="true" />
          Use my location
        </Button>
      </div>

      {styleUrl ? (
        <div
          ref={mapContainer}
          className="h-64 w-full overflow-hidden rounded-lg border bg-muted"
          aria-label="Branch location map"
        />
      ) : (
        <div className="flex h-32 items-center justify-center rounded-lg border border-dashed bg-muted/30 px-4 text-center text-xs text-muted-foreground">
          <span>
            Map preview is unavailable until <code>VITE_MAP_STYLE_URL</code> is configured. You can
            still search an address, use device location, or enter coordinates below.
          </span>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="location-latitude">Latitude</Label>
          <Input
            id="location-latitude"
            type="number"
            step="0.000001"
            min={-90}
            max={90}
            disabled={disabled}
            value={value.latitude ?? ''}
            onChange={(event) => {
              const parsed = event.target.value === '' ? null : Number(event.target.value)
              onChange({
                ...value,
                latitude: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                source: value.source ?? 'pin_adjusted',
              })
            }}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="location-longitude">Longitude</Label>
          <Input
            id="location-longitude"
            type="number"
            step="0.000001"
            min={-180}
            max={180}
            disabled={disabled}
            value={value.longitude ?? ''}
            onChange={(event) => {
              const parsed = event.target.value === '' ? null : Number(event.target.value)
              onChange({
                ...value,
                longitude: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                source: value.source ?? 'pin_adjusted',
              })
            }}
          />
        </div>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {hasPoint ? (
          <>
            <MapPin aria-hidden="true" className="size-3.5 text-primary" />
            Pin: {value.latitude?.toFixed(6)}, {value.longitude?.toFixed(6)} ·{' '}
            {value.source?.replace('_', ' ') ?? 'pin adjusted'}
          </>
        ) : (
          <>
            <Crosshair aria-hidden="true" className="size-3.5" />
            No pin set yet.
          </>
        )}
      </p>
    </div>
  )
}
