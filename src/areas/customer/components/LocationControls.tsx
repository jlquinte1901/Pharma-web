import { useState, type FormEvent } from 'react'
import { MapPin, Search } from 'lucide-react'
import { useGeocode } from '@/areas/customer/api/useGeocode'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import type { GeoPoint } from '@/areas/customer/model/location'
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
  onAreaSelected: (result: GeocodeResult) => void
  onCoordinatesEntered: (coords: { lat: number; lng: number }) => void
  onRadiusChange: (radius: number) => void
  onClearLocation: () => void
  /** Controlled by the page so a failed GPS attempt can reveal manual entry. */
  manualOpen?: boolean
  onManualOpenChange?: (open: boolean) => void
}

function areaErrorMessage(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.status === 503) {
      return 'Area search is unavailable right now. Use “Use my location”, “Use map centre”, or enter coordinates manually below.'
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
    'Area search failed. Use “Use my location”, “Use map centre”, or enter coordinates manually.',
  )
}

/**
 * Progressive-disclosure location options shown inside the Filters panel.
 * The primary "Use my location" action lives on the map itself.
 */
export function LocationControls({
  point,
  area,
  radius,
  radiusOptions,
  onAreaSelected,
  onCoordinatesEntered,
  onRadiusChange,
  onClearLocation,
  manualOpen,
  onManualOpenChange,
}: LocationControlsProps) {
  const geocode = useGeocode()
  const [internalManualOpen, setInternalManualOpen] = useState(false)
  const [areaQuery, setAreaQuery] = useState('')
  const [areaResults, setAreaResults] = useState<GeocodeResult[]>([])
  const [areaError, setAreaError] = useState<string | null>(null)
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)
  const isManualOpen = manualOpen ?? internalManualOpen
  const setManualOpen = onManualOpenChange ?? setInternalManualOpen
  const hasLocation = point !== null || area.trim() !== ''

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
    <section aria-label="Search location and radius" className="space-y-4">
      <div className="space-y-2">
        <span id="radius-label" className="text-xs font-semibold text-slate-600">
          Search radius
        </span>
        <div role="group" aria-labelledby="radius-label" className="flex flex-wrap gap-2">
          {radiusOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={radius === option.value}
              className={cn(
                'h-10 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                radius === option.value
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
              )}
              onClick={() => onRadiusChange(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {hasLocation ? (
        <button
          type="button"
          className="text-xs font-medium text-primary underline underline-offset-4 hover:text-primary/80"
          onClick={onClearLocation}
        >
          Clear current location
        </button>
      ) : null}

      <form className="space-y-2" onSubmit={(event) => void findArea(event)} noValidate>
        <Label htmlFor="customer-area-search" className="text-xs font-semibold text-slate-600">
          Search an area instead
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="customer-area-search"
            placeholder="e.g. Poblacion, Butuan City"
            className="h-10 bg-white"
            value={areaQuery}
            onChange={(event) => {
              setAreaQuery(event.target.value)
              setAreaError(null)
            }}
          />
          <Button
            type="submit"
            variant="outline"
            className="h-10 bg-white"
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
          <ul aria-label="Area results" className="space-y-1 rounded-xl border bg-white p-1">
            {areaResults.map((result) => (
              <li key={result.place_id ?? `${result.lat},${result.lng},${result.label}`}>
                <button
                  type="button"
                  className="flex min-h-10 w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-slate-50"
                  onClick={() => chooseArea(result)}
                >
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>{result.label}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <details
        open={isManualOpen}
        onToggle={(event) => setManualOpen(event.currentTarget.open)}
        className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5"
      >
        <summary className="cursor-pointer text-xs font-semibold text-slate-600">
          Enter coordinates manually (no map or area search needed)
        </summary>
        <form className="mt-3 space-y-2.5" onSubmit={submitManual} noValidate>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="customer-manual-lat" className="text-xs">
                Latitude
              </Label>
              <Input
                id="customer-manual-lat"
                inputMode="decimal"
                placeholder="8.9475"
                className="h-10 bg-white"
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
                className="h-10 bg-white"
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
          <Button type="submit" size="sm" variant="outline" className="h-10 bg-white">
            Use these coordinates
          </Button>
          <p className="text-xs text-muted-foreground">
            Coordinates are kept in memory for this browser tab only and are never added to the URL.
          </p>
        </form>
      </details>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Your location is used only for this search, is not stored, and never appears in the URL.
      </p>
    </section>
  )
}
