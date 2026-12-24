import { useState, type FormEvent, type ReactNode } from 'react'
import { Car, Footprints, LocateFixed, MapPin, RefreshCw, Search } from 'lucide-react'
import { useGeocode } from '@/areas/customer/api/useGeocode'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import type { DirectionsRoute, TravelMode } from '@/areas/customer/model/discovery/directions'
import {
  formatRouteDistance,
  formatRouteDuration,
} from '@/areas/customer/model/discovery/directions'
import { apiErrorMessage } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type DirectionsPanelProps = {
  destinationName: string
  hasDestinationCoordinates: boolean
  originLabel: string | null
  route: DirectionsRoute | null | undefined
  mode: TravelMode
  onModeChange: (mode: TravelMode) => void
  isLoading: boolean
  error: unknown
  onRetry: () => void
  locating: boolean
  locationError: string | null
  onUseMyLocation: () => void
  onSelectArea: (result: GeocodeResult) => void
  onChangeStartingPoint?: () => void
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-slate-600 hover:bg-white',
      )}
      onClick={onClick}
    >
      {icon}
      {label}
    </button>
  )
}

/**
 * In-app directions view. It replaces any external map hand-off: the route is
 * drawn on the PharmaSpot map and the steps stay inside the detail panel.
 */
export function DirectionsPanel({
  destinationName,
  hasDestinationCoordinates,
  originLabel,
  route,
  mode,
  onModeChange,
  isLoading,
  error,
  onRetry,
  locating,
  locationError,
  onUseMyLocation,
  onSelectArea,
  onChangeStartingPoint,
}: DirectionsPanelProps) {
  const geocode = useGeocode()
  const [areaQuery, setAreaQuery] = useState('')
  const [areaResults, setAreaResults] = useState<GeocodeResult[]>([])
  const [areaError, setAreaError] = useState<string | null>(null)

  async function findArea(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = areaQuery.trim()

    if (query.length < 2) {
      setAreaError('Enter at least 2 characters for the starting area.')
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
      setAreaError(
        apiErrorMessage(
          caught,
          'Area search is unavailable right now. You can use your current location instead.',
        ),
      )
    }
  }

  function chooseArea(result: GeocodeResult) {
    onSelectArea(result)
    setAreaQuery(result.label)
    setAreaResults([])
    setAreaError(null)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold tracking-widest text-primary uppercase">
          In PharmaSpot
        </p>
        <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.03em] text-slate-900">
          Directions
        </h2>
        <p className="text-xs leading-relaxed text-slate-500">
          Route to <span className="font-semibold text-slate-700">{destinationName}</span> — stay
          inside PharmaSpot, with no external map redirect.
        </p>
      </div>

      {!hasDestinationCoordinates ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-relaxed text-amber-950">
          This pharmacy has no map coordinates yet, so in-app directions are unavailable. You can
          still call them to confirm stock and location.
        </div>
      ) : !originLabel ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
            <p className="text-sm font-semibold text-slate-800">Choose a starting point</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Use your current location once, or search for a city / barangay. Nothing is stored.
            </p>
            <Button
              type="button"
              className="mt-3 h-10 rounded-full px-4 text-xs font-semibold"
              disabled={locating}
              onClick={onUseMyLocation}
            >
              <LocateFixed aria-hidden="true" />
              {locating ? 'Locating…' : 'Use my location'}
            </Button>
            {locating ? (
              <p role="status" className="mt-2 text-xs text-slate-500">
                Waiting for your browser location…
              </p>
            ) : null}
            {locationError ? (
              <p
                role="alert"
                className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950"
              >
                {locationError}
              </p>
            ) : null}
          </div>

          <form className="space-y-2" onSubmit={(event) => void findArea(event)} noValidate>
            <Label
              htmlFor="directions-area-search"
              className="text-xs font-semibold text-slate-600"
            >
              Or search a starting area
            </Label>
            <div className="flex gap-2">
              <Input
                id="directions-area-search"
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
                className="h-10 shrink-0 rounded-full bg-white px-3.5 text-xs font-semibold"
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
              <ul
                aria-label="Starting area results"
                className="space-y-1 rounded-xl border bg-white p-1"
              >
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
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <MapPin aria-hidden="true" className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                <p className="text-slate-500">
                  From <span className="font-semibold text-slate-800">{originLabel}</span>
                </p>
                <p className="text-slate-500">
                  To <span className="font-semibold text-slate-800">{destinationName}</span>
                </p>
              </div>
              {onChangeStartingPoint ? (
                <button
                  type="button"
                  className="shrink-0 text-[11px] font-semibold text-primary underline underline-offset-4 hover:text-primary/80"
                  onClick={onChangeStartingPoint}
                >
                  Change
                </button>
              ) : null}
            </div>

            <div
              role="group"
              aria-label="Travel mode"
              className="mt-3 flex gap-1 rounded-full border border-slate-200 bg-slate-100 p-1"
            >
              <ModeButton
                active={mode === 'driving'}
                icon={<Car aria-hidden="true" className="size-3.5" />}
                label="Driving"
                onClick={() => onModeChange('driving')}
              />
              <ModeButton
                active={mode === 'foot'}
                icon={<Footprints aria-hidden="true" className="size-3.5" />}
                label="Walking"
                onClick={() => onModeChange('foot')}
              />
            </div>
          </div>

          {isLoading ? (
            <div
              role="status"
              className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <p className="text-sm font-semibold text-slate-800">Finding the best route…</p>
              <p className="text-xs text-slate-500">This usually takes a moment.</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-relaxed text-amber-950"
            >
              <p>{apiErrorMessage(error, 'Could not load directions right now.')}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-9 rounded-full border-amber-300 bg-white px-3.5 text-xs font-semibold"
                onClick={onRetry}
              >
                <RefreshCw aria-hidden="true" />
                Try again
              </Button>
            </div>
          ) : route ? (
            <>
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.045] p-4">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-2xl leading-none font-semibold tracking-[-0.03em] text-slate-900">
                      {formatRouteDuration(route.durationSeconds)}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {mode === 'driving' ? 'Driving' : 'Walking'} ·{' '}
                      {formatRouteDistance(route.distanceMeters)}
                    </p>
                  </div>
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-white text-primary shadow-sm">
                    {mode === 'driving' ? (
                      <Car aria-hidden="true" className="size-4" />
                    ) : (
                      <Footprints aria-hidden="true" className="size-4" />
                    )}
                  </span>
                </div>
                {route.via.length > 0 ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    Via {route.via.join(' · ')}
                  </p>
                ) : null}
              </div>

              <section aria-labelledby="directions-steps-heading" className="space-y-1">
                <h3
                  id="directions-steps-heading"
                  className="px-0.5 text-[11px] font-semibold tracking-widest text-slate-500 uppercase"
                >
                  Steps
                </h3>
                <ol className="space-y-1.5">
                  {route.steps.map((step, index) => (
                    <li
                      key={`${index}-${step.instruction}`}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 text-xs"
                    >
                      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-600">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 leading-relaxed text-slate-700">
                        {step.instruction}
                      </span>
                      {step.distanceMeters > 0 ? (
                        <span className="shrink-0 text-[11px] font-medium text-slate-500">
                          {formatRouteDistance(step.distanceMeters)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </section>

              <p className="text-[11px] leading-relaxed text-slate-500">
                Route data © OpenStreetMap contributors. Times are estimates. Call the pharmacy
                before travelling.
              </p>
            </>
          ) : null}
        </div>
      )}
    </div>
  )
}
