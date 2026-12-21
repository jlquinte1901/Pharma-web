import { useState, type FormEvent } from 'react'
import { LocateFixed, MapPin, Search, X } from 'lucide-react'
import { useGeocode } from '@/areas/customer/api/useGeocode'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import {
  DeviceLocationError,
  activeLocationLabel,
  deviceLocationErrorMessage,
  requestDeviceLocation,
  type GeoPoint,
} from '@/areas/customer/model/location'
import { ApiError, apiErrorMessage } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export type RadiusOption = {
  value: number
  label: string
}

type LocationControlsProps = {
  point: GeoPoint | null
  area: string
  radius: number
  radiusOptions: RadiusOption[]
  onLocated: (coords: { lat: number; lng: number }) => void
  onAreaSelected: (result: GeocodeResult) => void
  onCoordinatesEntered: (coords: { lat: number; lng: number }) => void
  onRadiusChange: (radius: number) => void
  onClearLocation: () => void
}

function areaErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 503) {
      return 'Area search is not configured on the server yet. Use “Use my location” or enter coordinates manually below.'
    }

    if (caught.status === 429) {
      return 'Too many area lookups. Please wait a moment and try again.'
    }

    if (caught.status === 422) {
      return 'Enter at least 2 characters for the area search.'
    }
  }

  return apiErrorMessage(
    caught,
    'Area search failed. Use “Use my location” or enter coordinates manually.',
  )
}

export function LocationControls({
  point,
  area,
  radius,
  radiusOptions,
  onLocated,
  onAreaSelected,
  onCoordinatesEntered,
  onRadiusChange,
  onClearLocation,
}: LocationControlsProps) {
  const geocode = useGeocode()
  const [locating, setLocating] = useState(false)
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [areaQuery, setAreaQuery] = useState('')
  const [areaResults, setAreaResults] = useState<GeocodeResult[]>([])
  const [areaError, setAreaError] = useState<string | null>(null)
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)
  const [manualOpen, setManualOpen] = useState(false)
  const locationLabel = activeLocationLabel(point, area)

  async function locateMe() {
    setGpsError(null)
    setLocating(true)

    try {
      const coords = await requestDeviceLocation()
      onLocated(coords)
    } catch (caught) {
      setGpsError(
        caught instanceof DeviceLocationError
          ? deviceLocationErrorMessage(caught.code)
          : deviceLocationErrorMessage('unavailable'),
      )
      // Open the manual coordinates fallback so the user is never stuck.
      setManualOpen(true)
    } finally {
      setLocating(false)
    }
  }

  async function findArea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = areaQuery.trim()

    if (query.length < 2) {
      setAreaError('Enter at least 2 characters for the area search.')
      return
    }

    setAreaError(null)
    setAreaResults([])

    try {
      const results = await geocode.mutateAsync(query)

      if (results.length === 0) {
        setAreaError('No matching area was found. Try a nearby city, barangay, or landmark.')
        return
      }

      setAreaResults(results)
    } catch (caught) {
      setAreaError(areaErrorMessage(caught))
    }
  }

  function chooseArea(result: GeocodeResult) {
    onAreaSelected(result)
    setAreaQuery(result.label)
    setAreaResults([])
    setAreaError(null)
  }

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const lat = Number(manualLat)
    const lng = Number(manualLng)

    if (
      manualLat.trim() === '' ||
      manualLng.trim() === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      setManualError('Enter both latitude and longitude as numbers.')
      return
    }

    if (lat < -90 || lat > 90) {
      setManualError('Latitude must be between -90 and 90.')
      return
    }

    if (lng < -180 || lng > 180) {
      setManualError('Longitude must be between -180 and 180.')
      return
    }

    setManualError(null)
    onCoordinatesEntered({ lat, lng })
  }

  return (
    <section
      aria-label="Search location and radius"
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={locating} onClick={() => void locateMe()}>
          <LocateFixed aria-hidden="true" />
          {locating ? 'Locating…' : 'Use my location'}
        </Button>

        {locationLabel ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-primary/10 py-1 pr-1 pl-2.5 text-xs font-medium text-primary">
            <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{locationLabel}</span>
            <button
              type="button"
              aria-label="Clear location"
              className="rounded-full p-1 hover:bg-primary/15"
              onClick={onClearLocation}
            >
              <X aria-hidden="true" className="size-3" />
            </button>
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">No search location set yet.</span>
        )}
      </div>

      {gpsError ? (
        <p role="alert" className="text-xs text-destructive">
          {gpsError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <span id="radius-label" className="text-xs font-medium text-muted-foreground">
          Radius
        </span>
        <div role="group" aria-labelledby="radius-label" className="flex flex-wrap gap-1.5">
          {radiusOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={radius === option.value}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                radius === option.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-muted',
              )}
              onClick={() => onRadiusChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <form className="space-y-2" onSubmit={(event) => void findArea(event)} noValidate>
        <Label htmlFor="customer-area-search" className="text-xs font-medium text-muted-foreground">
          Or search an area
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="customer-area-search"
            placeholder="e.g. Poblacion, Butuan City"
            value={areaQuery}
            onChange={(event) => {
              setAreaQuery(event.target.value)
              setAreaError(null)
            }}
          />
          <Button
            type="submit"
            variant="outline"
            disabled={geocode.isPending || areaQuery.trim().length < 2}
          >
            <Search aria-hidden="true" />
            {geocode.isPending ? 'Finding…' : 'Find area'}
          </Button>
        </div>

        {areaError ? (
          <p role="alert" className="text-xs text-destructive">
            {areaError}
          </p>
        ) : null}

        {areaResults.length > 0 ? (
          <ul aria-label="Area results" className="space-y-1 rounded-lg border bg-background p-1">
            {areaResults.map((result) => (
              <li key={result.place_id ?? `${result.lat},${result.lng},${result.label}`}>
                <button
                  type="button"
                  className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                  onClick={() => chooseArea(result)}
                >
                  <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <span>{result.label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <details
        open={manualOpen}
        onToggle={(event) => setManualOpen(event.currentTarget.open)}
        className="rounded-lg border border-dashed bg-muted/20 p-3"
      >
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
          Enter coordinates manually (no map or area search needed)
        </summary>
        <form className="mt-3 space-y-2" onSubmit={submitManual} noValidate>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="customer-manual-lat" className="text-xs">
                Latitude
              </Label>
              <Input
                id="customer-manual-lat"
                inputMode="decimal"
                placeholder="8.9475"
                value={manualLat}
                onChange={(event) => {
                  setManualLat(event.target.value)
                  setManualError(null)
                }}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="customer-manual-lng" className="text-xs">
                Longitude
              </Label>
              <Input
                id="customer-manual-lng"
                inputMode="decimal"
                placeholder="125.5406"
                value={manualLng}
                onChange={(event) => {
                  setManualLng(event.target.value)
                  setManualError(null)
                }}
              />
            </div>
          </div>
          {manualError ? (
            <p role="alert" className="text-xs text-destructive">
              {manualError}
            </p>
          ) : null}
          <Button type="submit" size="sm" variant="outline">
            Use these coordinates
          </Button>
          <p className="text-xs text-muted-foreground">
            Coordinates are kept in memory for this browser tab only and are never added to the URL.
          </p>
        </form>
      </details>

      <p className="text-xs text-muted-foreground">
        Your location is used only for this search, is not stored, and never appears in the URL.
      </p>
    </section>
  )
}
