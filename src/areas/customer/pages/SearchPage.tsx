import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, RefreshCw, List, Map as MapIcon } from 'lucide-react'
import { usePublicConfig } from '@/areas/customer/api/usePublicConfig'
import { usePublicSearch } from '@/areas/customer/api/usePublicSearch'
import { CustomerHeader } from '@/areas/customer/components/CustomerHeader'
import { LocationControls, type RadiusOption } from '@/areas/customer/components/LocationControls'
import { NearbyPharmacies } from '@/areas/customer/components/NearbyPharmacies'
import { OfflineScreen } from '@/areas/customer/components/OfflineScreen'
import { PreferredPharmacyCard } from '@/areas/customer/components/PreferredPharmacyCard'
import { ResultGroups } from '@/areas/customer/components/ResultGroups'
import { ResultSkeleton } from '@/areas/customer/components/ResultSkeleton'
import { SearchBar } from '@/areas/customer/components/SearchBar'
import { StatusLegend } from '@/areas/customer/components/StatusLegend'
import { usePreferredPharmacy } from '@/areas/customer/hooks/usePreferredPharmacy'
import { recordEngagement } from '@/shared/lib/engagement'
import { formatGeneratedAt } from '@/areas/customer/model/discovery/format'
import type {
  GeocodeResult,
  MedicineSuggestion,
  PublicSearchQuery,
  SearchResult,
} from '@/areas/customer/model/discovery/types'
import {
  activeLocationLabel,
  nearLocationLabel,
  useCustomerLocation,
} from '@/areas/customer/model/location'
import { ApiError, toApiError } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DisclaimerBanner } from '@/shared/ui/disclaimer-banner'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

const SearchMap = lazy(() => import('@/areas/customer/components/SearchMap'))

const RESULTS_PER_PAGE = 50
const DEFAULT_RADIUS_KM = 5
const DEFAULT_RADIUS_OPTIONS = [2, 5, 10]
const WIDER_RADIUS_KM = 25 // fourth chip: wider search area

function buildRadiusOptions(rawOptions: unknown, maxRadius: number): RadiusOption[] {
  const parsed = Array.isArray(rawOptions)
    ? rawOptions.filter(
        (value): value is number =>
          typeof value === 'number' && Number.isFinite(value) && value >= 0.5 && value <= maxRadius,
      )
    : []
  const base = (parsed.length > 0 ? parsed : DEFAULT_RADIUS_OPTIONS).filter(
    (value) => value <= maxRadius,
  )
  const unique = Array.from(new Set(base)).sort((left, right) => left - right)
  const options: RadiusOption[] = unique.map((value) => ({ value, label: `${value} km` }))
  const wider = Math.min(WIDER_RADIUS_KM, maxRadius)
  const largest = options[options.length - 1]?.value ?? 0

  if (wider > largest) {
    options.push({ value: wider, label: `Wider (${wider} km)` })
  }

  return options
}

function parseRadius(value: string | null, maxRadius: number): number | null {
  if (value === null || value.trim() === '') {
    return null
  }

  const parsed = Number(value)

  if (!Number.isFinite(parsed) || parsed < 0.5 || parsed > maxRadius) {
    return null
  }

  return parsed
}

function SearchError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const apiError = error instanceof ApiError ? error : toApiError(error)

  if (apiError.status === 429) {
    return (
      <EmptyState
        title="Too many searches right now"
        description="Please wait a minute before searching again. Results are cached briefly, so trying again shortly will still be quick."
        action={
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        }
      />
    )
  }

  if (apiError.status === 503 || apiError.code === 'geocoding_unavailable') {
    return (
      <ErrorState
        title="Area search is unavailable"
        message="We could not look up that area because area search is not configured on the server. Use “Use my location” or enter coordinates manually, then search again."
        requestId={apiError.requestId}
        onRetry={onRetry}
      />
    )
  }

  if (apiError.status === 422) {
    return (
      <ErrorState
        title="Location not found"
        message={`${apiError.message} Check the area name, or use “Use my location” / manual coordinates.`}
        requestId={apiError.requestId}
        onRetry={onRetry}
      />
    )
  }

  return (
    <ErrorState
      title="We could not load results"
      message={apiError.message}
      requestId={apiError.requestId}
      onRetry={onRetry}
    />
  )
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const config = usePublicConfig()
  const locationContext = useCustomerLocation()
  const point = locationContext.point

  const q = (searchParams.get('q') ?? '').trim()
  const strength = searchParams.get('strength') ?? ''
  const form = searchParams.get('form') ?? ''
  const area = searchParams.get('area') ?? ''
  const maxRadius = config.data?.data.max_radius_km ?? 50
  const radius = parseRadius(searchParams.get('radius'), maxRadius) ?? DEFAULT_RADIUS_KM
  const radiusOptions = useMemo(
    () => buildRadiusOptions(config.data?.data.radius_options_km, maxRadius),
    [config.data?.data.radius_options_km, maxRadius],
  )

  const [page, setPage] = useState(1)
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list')
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null)
  const [revealBranchId, setRevealBranchId] = useState<string | null>(null)
  const [onlyAtPreferred, setOnlyAtPreferred] = useState(false)
  const listTopRef = useRef<HTMLDivElement | null>(null)
  const lastEngagedKeyRef = useRef<string | null>(null)
  const preferredHook = usePreferredPharmacy()
  const preferred = preferredHook.preferred

  const patchParams = useCallback(
    (patch: Record<string, string | null>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)

          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === '') {
              next.delete(key)
            } else {
              next.set(key, value)
            }
          }

          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const apiParams = useMemo<PublicSearchQuery>(
    () => ({
      q,
      strength: strength || null,
      dosage_form: form || null,
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
      area: point ? null : area.trim() || null,
      radius_km: radius,
      page,
      per_page: RESULTS_PER_PAGE,
    }),
    [q, strength, form, point, area, radius, page],
  )
  const searchKey = JSON.stringify(apiParams)

  const hasLocation = point !== null || area.trim() !== ''
  const canSearch = q.length >= 2 && hasLocation
  const search = usePublicSearch(apiParams, canSearch)

  useEffect(() => {
    setPage(1)
  }, [q, strength, form, radius, point, area])

  useEffect(() => {
    setSelectedBranchId(null)
    setRevealBranchId(null)
  }, [searchKey])

  useEffect(() => {
    if (!revealBranchId) {
      return
    }

    const element = document.getElementById(`result-${revealBranchId}`)

    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }

    setRevealBranchId(null)
  }, [revealBranchId, viewMode])

  // URL only ever receives q, strength, form, radius, area (and page is local).
  const replaceSearch = useCallback(
    (next: { q: string; strength?: string | null; form?: string | null }) => {
      patchParams({
        q: next.q.trim() || null,
        strength: next.strength?.trim() || null,
        form: next.form?.trim() || null,
      })
    },
    [patchParams],
  )

  function handleSearch(query: string, filters: { strength: string; form: string }) {
    replaceSearch({ q: query, strength: filters.strength, form: filters.form })
  }

  function handleSelectSuggestion(suggestion: MedicineSuggestion) {
    replaceSearch({
      q: suggestion.generic_name,
      strength: suggestion.strength,
      form: suggestion.dosage_form,
    })
  }

  function handleQuickSearch(name: string) {
    replaceSearch({ q: name, strength: null, form: null })
  }

  function handleLocated(coords: { lat: number; lng: number }) {
    locationContext.setPoint({ ...coords, origin: 'gps', label: null })
    patchParams({ area: null })
  }

  function handleAreaSelected(result: GeocodeResult) {
    const label = result.label.slice(0, 200)
    locationContext.setPoint({ lat: result.lat, lng: result.lng, origin: 'area', label })
    patchParams({ area: label })
  }

  function handleCoordinatesEntered(coords: { lat: number; lng: number }) {
    locationContext.setPoint({ ...coords, origin: 'manual', label: null })
    patchParams({ area: null })
  }

  function handleClearLocation() {
    locationContext.clearPoint()
    patchParams({ area: null })
  }

  function handleSearchArea(center: { lat: number; lng: number }) {
    locationContext.setPoint({ lat: center.lat, lng: center.lng, origin: 'map', label: null })
    patchParams({ area: null })
  }

  function handleRadiusChange(nextRadius: number) {
    patchParams({ radius: String(nextRadius) })
  }

  function handleSelectFromCard(branchId: string) {
    setSelectedBranchId(branchId)
    setViewMode('map')
  }

  function handleSelectFromMap(branchId: string) {
    setSelectedBranchId(branchId)
    setRevealBranchId(branchId)
  }

  const detailPath = useCallback(
    (result: SearchResult) => {
      const params = new URLSearchParams()
      params.set('medicine_id', result.medicine.id)
      params.set('q', q)
      if (strength) {
        params.set('strength', strength)
      }
      if (form) {
        params.set('form', form)
      }
      params.set('radius', String(radius))
      if (area.trim()) {
        params.set('area', area.trim())
      }

      return `/pharmacies/${encodeURIComponent(result.branch.id)}?${params.toString()}`
    },
    [q, strength, form, radius, area],
  )

  const locationLabel = activeLocationLabel(point, area)
  const nearLabel = nearLocationLabel(point, area)
  const searchData = search.data
  const results = searchData?.data ?? []
  const totalResults = searchData?.meta.total ?? 0
  const filteredToPreferred = onlyAtPreferred && preferred !== null
  const visibleResults = filteredToPreferred
    ? results.filter((result) => result.branch.id === preferred.id)
    : results
  const lastPage = searchData?.meta.last_page ?? 1
  const generatedLabel = formatGeneratedAt(searchData?.generated_at)
  const disclaimer = searchData?.disclaimer ?? config.data?.data.disclaimer ?? undefined
  const nextRadius = radiusOptions.find((option) => option.value > radius) ?? null
  const showMap = viewMode === 'map' && visibleResults.length > 0 && point !== null

  useEffect(() => {
    if (!canSearch || !search.data) {
      return
    }

    if (lastEngagedKeyRef.current === searchKey) {
      return
    }

    lastEngagedKeyRef.current = searchKey
    recordEngagement()
  }, [canSearch, search.data, searchKey])

  let resultsContent

  if (q.length === 0) {
    resultsContent = (
      <div className="space-y-4">
        <StatusLegend />
        <section
          aria-labelledby="how-it-works-heading"
          className="rounded-xl border bg-card p-4 text-sm"
        >
          <h2 id="how-it-works-heading" className="font-semibold">
            How searching works
          </h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Type a medicine name and pick a suggestion, or press Enter to search.</li>
            <li>
              Tap “Use my location”, search an area, or enter coordinates. Nothing is shared until
              you tap, and coordinates never go into the URL.
            </li>
            <li>
              Results are grouped by how recently each pharmacy confirmed stock — most reliable
              first.
            </li>
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Try a search:</span>
            {['Paracetamol', 'Ibuprofen', 'Amoxicillin', 'Cetirizine'].map((name) => (
              <button
                key={name}
                type="button"
                className="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-muted"
                onClick={() => handleQuickSearch(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </section>
      </div>
    )
  } else if (q.length < 2) {
    resultsContent = (
      <EmptyState
        title="Keep typing"
        description="A medicine search needs at least 2 characters."
      />
    )
  } else if (!hasLocation) {
    resultsContent = (
      <EmptyState
        title="Where should we search?"
        description="Tap “Use my location”, search an area, or enter coordinates above to see nearby pharmacies. Your location stays in this tab only."
      />
    )
  } else if (search.isPending) {
    resultsContent = <ResultSkeleton />
  } else if (search.isError && !searchData) {
    const apiError = search.error instanceof ApiError ? search.error : toApiError(search.error)
    const isOffline =
      (typeof navigator !== 'undefined' && navigator.onLine === false) || apiError.status === 0

    resultsContent = isOffline ? (
      <OfflineScreen preferred={preferred} />
    ) : (
      <SearchError error={search.error} onRetry={() => void search.refetch()} />
    )
  } else if (searchData) {
    resultsContent = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">
              {filteredToPreferred ? visibleResults.length : totalResults}{' '}
              {(filteredToPreferred ? visibleResults.length : totalResults) === 1
                ? 'pharmacy'
                : 'pharmacies'}{' '}
              near {nearLabel}
            </h2>
            <p className="text-sm text-muted-foreground">
              {results[0]?.medicine.label ? `${results[0].medicine.label} · ` : ''}
              Within {radius} km
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2">
          <p className="text-xs text-muted-foreground">
            {generatedLabel ? `Results as of ${generatedLabel}` : 'Results timestamp unavailable'}
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label="Refresh results"
            disabled={search.isFetching}
            onClick={() => void search.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={search.isFetching ? 'animate-spin' : undefined}
            />
            {search.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>

        {search.isRefetchError ? (
          <Alert>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Could not refresh results. Showing results from{' '}
                {generatedLabel ?? 'the last successful search'}.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void search.refetch()}
              >
                Retry refresh
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        <DisclaimerBanner text={disclaimer} />

        {results.length === 0 ? (
          page > 1 ? (
            <EmptyState
              title="No more results on this page"
              description="Go back to the first page to see the pharmacies we found."
              action={
                <Button type="button" variant="outline" onClick={() => setPage(1)}>
                  Back to first page
                </Button>
              }
            />
          ) : (
            <EmptyState
              title={`No pharmacies found within ${radius} km`}
              description={`We could not find a pharmacy reporting this medicine near ${nearLabel}. Try a wider radius, check the spelling, or change your location.`}
              action={
                nextRadius ? (
                  <Button type="button" onClick={() => handleRadiusChange(nextRadius.value)}>
                    <Plus aria-hidden="true" />
                    Widen search to {nextRadius.value} km
                  </Button>
                ) : undefined
              }
            />
          )
        ) : visibleResults.length === 0 ? (
          <EmptyState
            title="Not listed at your saved pharmacy"
            description={`${preferred?.name ?? 'Your pharmacy'} did not list this medicine within ${radius} km. It may still be available — call them to ask — or view all pharmacies.`}
            action={
              <Button type="button" variant="outline" onClick={() => setOnlyAtPreferred(false)}>
                Show all pharmacies
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Results view"
                className="inline-flex rounded-lg border bg-card p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'list'}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium',
                    viewMode === 'list'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted',
                  )}
                  onClick={() => setViewMode('list')}
                >
                  <List aria-hidden="true" className="size-3.5" />
                  List
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'map'}
                  disabled={point === null}
                  title={
                    point === null
                      ? 'Use “Use my location”, an area, or coordinates to enable the map.'
                      : undefined
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-50',
                    viewMode === 'map'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted',
                  )}
                  onClick={() => setViewMode('map')}
                >
                  <MapIcon aria-hidden="true" className="size-3.5" />
                  Map
                </button>
              </div>
              {preferred ? (
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={onlyAtPreferred}
                    onChange={(event) => setOnlyAtPreferred(event.target.checked)}
                  />
                  Filter results to my pharmacy
                </label>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {locationLabel ? `Search point: ${locationLabel}` : null}
              </p>
            </div>

            {viewMode === 'map' && point === null ? (
              <p className="text-xs text-muted-foreground">
                The map needs a search point in memory. Use “Use my location”, pick an area, or
                enter coordinates to enable it.
              </p>
            ) : null}

            {showMap ? (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
                <div className="lg:sticky lg:top-4">
                  <Suspense
                    fallback={
                      <div className="flex h-64 w-full items-center justify-center rounded-xl border bg-muted text-xs text-muted-foreground sm:h-80 lg:h-[30rem]">
                        Loading map…
                      </div>
                    }
                  >
                    <SearchMap
                      items={visibleResults}
                      selectedBranchId={selectedBranchId}
                      center={{ lat: point.lat, lng: point.lng }}
                      radiusKm={radius}
                      onSelectBranch={handleSelectFromMap}
                      onSearchArea={handleSearchArea}
                    />
                  </Suspense>
                </div>
                <div ref={listTopRef} className="min-w-0">
                  <ResultGroups
                    results={visibleResults}
                    selectedBranchId={selectedBranchId}
                    onSelect={handleSelectFromCard}
                    detailPath={detailPath}
                  />
                </div>
              </div>
            ) : (
              <div ref={listTopRef} className="min-w-0">
                <ResultGroups
                  results={visibleResults}
                  selectedBranchId={selectedBranchId}
                  onSelect={handleSelectFromCard}
                  detailPath={detailPath}
                />
              </div>
            )}

            {lastPage > 1 ? (
              <div className="flex items-center justify-between gap-3 text-sm">
                <p className="text-muted-foreground">
                  Page {page} of {lastPage} · {totalResults} pharmacies
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={page >= lastPage}
                    onClick={() => setPage((current) => Math.min(lastPage, current + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    )
  }

  return (
    <main className="min-h-svh bg-background">
      <CustomerHeader />

      <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        <section className="space-y-4 pt-6 sm:pt-10">
          {q.length === 0 ? (
            <div className="max-w-2xl space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Check reported medicine availability before you travel.
              </h1>
              <p className="text-sm text-muted-foreground sm:text-base">
                Search a medicine, see nearby pharmacies grouped by how recently they confirmed
                stock, and always call ahead to confirm.
              </p>
            </div>
          ) : null}

          <SearchBar
            initialQuery={q}
            strength={strength}
            form={form}
            onSearch={handleSearch}
            onSelectSuggestion={handleSelectSuggestion}
            onClearStrength={() => patchParams({ strength: null })}
            onClearForm={() => patchParams({ form: null })}
            onQueryEdited={() => patchParams({ strength: null, form: null })}
          />

          <LocationControls
            point={point}
            area={area}
            radius={radius}
            radiusOptions={radiusOptions}
            onLocated={handleLocated}
            onAreaSelected={handleAreaSelected}
            onCoordinatesEntered={handleCoordinatesEntered}
            onRadiusChange={handleRadiusChange}
            onClearLocation={handleClearLocation}
          />

          {preferred ? (
            <PreferredPharmacyCard
              preferred={preferred}
              onlyAtPreferred={onlyAtPreferred}
              onToggleOnly={setOnlyAtPreferred}
              onRemove={() => {
                preferredHook.clear()
                setOnlyAtPreferred(false)
              }}
            />
          ) : null}
        </section>

        <section className="mt-6 space-y-4" aria-label="Search results" aria-live="polite">
          {resultsContent}
        </section>

        {point ? (
          <div className="mt-8">
            <NearbyPharmacies point={{ lat: point.lat, lng: point.lng }} radiusKm={radius} />
          </div>
        ) : null}

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
          <p>PharmaSpot shows pharmacy-reported availability, never guarantees.</p>
          <Link className="underline underline-offset-4 hover:text-foreground" to={routes.tenant}>
            Pharmacy portal
          </Link>
        </footer>
      </div>
    </main>
  )
}
