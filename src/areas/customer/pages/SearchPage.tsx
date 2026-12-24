import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ChevronDown,
  ChevronUp,
  Info,
  LocateFixed,
  MapPin,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { usePublicConfig } from '@/areas/customer/api/usePublicConfig'
import { usePublicSearch } from '@/areas/customer/api/usePublicSearch'
import { LocationControls, type RadiusOption } from '@/areas/customer/components/LocationControls'
import { NearbyPharmacies } from '@/areas/customer/components/NearbyPharmacies'
import { OfflineScreen } from '@/areas/customer/components/OfflineScreen'
import { PreferredPharmacyCard } from '@/areas/customer/components/PreferredPharmacyCard'
import { ResultGroups } from '@/areas/customer/components/ResultGroups'
import { ResultSkeleton } from '@/areas/customer/components/ResultSkeleton'
import { SearchBar } from '@/areas/customer/components/SearchBar'
import { useLocateMe } from '@/areas/customer/hooks/useLocateMe'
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
  DEFAULT_MAP_CENTER,
  activeLocationLabel,
  nearLocationLabel,
  useCustomerLocation,
} from '@/areas/customer/model/location'
import { ApiError, toApiError } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { BrandMark } from '@/shared/ui/brand-mark'
import { Button } from '@/shared/ui/button'
import { DisclaimerBanner } from '@/shared/ui/disclaimer-banner'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

const SearchMap = lazy(() => import('@/areas/customer/components/SearchMap'))
const StatusLegendDialog = lazy(() => import('@/areas/customer/components/StatusLegendDialog'))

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

function MapLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#e8eef2]">
      <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm">
        Loading map…
      </span>
    </div>
  )
}

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const config = usePublicConfig()
  const locationContext = useCustomerLocation()
  const point = locationContext.point
  const { locateMe, locating, error: gpsError, clearError: clearGpsError } = useLocateMe()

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
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null)
  const [revealBranchId, setRevealBranchId] = useState<string | null>(null)
  const [onlyAtPreferred, setOnlyAtPreferred] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [sheetExpanded, setSheetExpanded] = useState(false)
  const [legendOpen, setLegendOpen] = useState(false)
  const [mapViewCenter, setMapViewCenter] = useState<{ lat: number; lng: number }>(
    DEFAULT_MAP_CENTER,
  )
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
  }, [revealBranchId, sheetExpanded])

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
    clearGpsError()
    setFiltersOpen(false)
    setManualOpen(false)
  }

  async function handleLocateClick() {
    const coords = await locateMe()

    if (coords) {
      handleLocated(coords)
    }
    // On failure the fallback notice appears with one-tap "Use map centre",
    // retry, and optional manual coordinates. Never force the manual form.
  }

  function handleUseMapCentre() {
    handleSearchArea(mapViewCenter)
    setManualOpen(false)
  }

  function handleAreaSelected(result: GeocodeResult) {
    const label = result.label.slice(0, 200)
    locationContext.setPoint({ lat: result.lat, lng: result.lng, origin: 'area', label })
    patchParams({ area: label })
    clearGpsError()
    setFiltersOpen(false)
  }

  function handleCoordinatesEntered(coords: { lat: number; lng: number }) {
    locationContext.setPoint({ ...coords, origin: 'manual', label: null })
    patchParams({ area: null })
    clearGpsError()
  }

  function handleClearLocation() {
    locationContext.clearPoint()
    patchParams({ area: null })
  }

  function handleSearchArea(center: { lat: number; lng: number }) {
    locationContext.setPoint({ lat: center.lat, lng: center.lng, origin: 'map', label: null })
    patchParams({ area: null })
    clearGpsError()
  }

  function handleRadiusChange(nextRadius: number) {
    patchParams({ radius: String(nextRadius) })
  }

  function handleSelectFromCard(branchId: string) {
    setSelectedBranchId(branchId)
    setSheetExpanded(false)
  }

  function handleSelectFromMap(branchId: string) {
    setSelectedBranchId(branchId)
    setRevealBranchId(branchId)
    setSheetExpanded(true)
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
  const mapCenter = point ? { lat: point.lat, lng: point.lng } : DEFAULT_MAP_CENTER
  const mapItems = canSearch && searchData ? visibleResults : []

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
      <div className="space-y-4 pb-1">
        <div className="space-y-1.5 px-0.5">
          <h1 className="text-[22px] leading-[1.15] font-semibold tracking-[-0.03em] text-slate-900 sm:text-2xl">
            Check reported medicine availability before you travel.
          </h1>
          <p className="text-[13px] leading-relaxed text-slate-500">
            Search a medicine, see nearby pharmacies on the map, and always call ahead to confirm.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-0.5">
          <span className="text-[11px] font-medium text-slate-500">Try a search</span>
          {['Paracetamol', 'Ibuprofen', 'Amoxicillin', 'Cetirizine'].map((name) => (
            <button
              key={name}
              type="button"
              className="inline-flex h-9 items-center rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => handleQuickSearch(name)}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <MapPin aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">The map is ready — no GPS needed</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
              Pan the map and tap “Search this area”, or use the locate button. Nothing is shared
              until you tap.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="inline-flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-1 text-left text-xs font-semibold text-primary hover:text-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          onClick={() => setLegendOpen(true)}
        >
          What do these labels mean?
          <Info aria-hidden="true" className="size-4" />
        </button>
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
        description="Tap the locate button on the map, search an area, or enter coordinates. Your location stays in this tab only."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              size="sm"
              className="h-10 rounded-full px-4"
              disabled={locating}
              onClick={() => void handleLocateClick()}
            >
              <LocateFixed aria-hidden="true" />
              {locating ? 'Locating…' : 'Use my location'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-10 rounded-full px-4"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal aria-hidden="true" />
              Search an area
            </Button>
          </div>
        }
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
    const displayCount = filteredToPreferred ? visibleResults.length : totalResults

    resultsContent = (
      <div className="space-y-3">
        <div className="px-0.5">
          <h2 className="text-[15px] leading-snug font-semibold tracking-[-0.015em] text-slate-900">
            {displayCount} {displayCount === 1 ? 'pharmacy' : 'pharmacies'} near {nearLabel}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[11px] text-slate-500">
            {results[0]?.medicine.label ? (
              <span className="font-medium text-slate-600">{results[0].medicine.label}</span>
            ) : null}
            {results[0]?.medicine.label ? <span aria-hidden="true">·</span> : null}
            <span>Within {radius} km</span>
            {locationLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden="true" className="size-3" />
                  <span>Search point: {locationLabel}</span>
                </span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5">
          <p className="text-[11px] text-slate-500">
            {generatedLabel ? `Results as of ${generatedLabel}` : 'Results timestamp unavailable'}
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 shrink-0 rounded-full px-2.5 text-[11px] font-semibold"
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
          <Alert className="rounded-xl">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Could not refresh results. Showing results from{' '}
                {generatedLabel ?? 'the last successful search'}.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-full"
                onClick={() => void search.refetch()}
              >
                Retry refresh
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        <DisclaimerBanner text={disclaimer} className="rounded-xl bg-slate-50/80" />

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
                  <Button
                    type="button"
                    className="h-10 rounded-full px-4"
                    onClick={() => handleRadiusChange(nextRadius.value)}
                  >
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
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-full px-4"
                onClick={() => setOnlyAtPreferred(false)}
              >
                Show all pharmacies
              </Button>
            }
          />
        ) : (
          <>
            <ResultGroups
              results={visibleResults}
              selectedBranchId={selectedBranchId}
              onSelect={handleSelectFromCard}
              detailPath={detailPath}
            />

            {lastPage > 1 ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs">
                <p className="text-slate-500">
                  Page {page} of {lastPage} · {totalResults} pharmacies
                </p>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-full"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-full"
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

  const hasResultSheet = canSearch && searchData !== undefined
  const sheetHeight = sheetExpanded ? '78svh' : hasResultSheet ? '48svh' : '38svh'
  const pageStyle = { '--ps-sheet-height': sheetHeight } as CSSProperties

  return (
    <main
      className="relative h-svh w-full overflow-hidden bg-[#e8eef2] text-slate-900"
      style={pageStyle}
    >
      <div className="absolute inset-0">
        <Suspense fallback={<MapLoading />}>
          <SearchMap
            items={mapItems}
            selectedBranchId={selectedBranchId}
            center={mapCenter}
            radiusKm={radius}
            onSelectBranch={handleSelectFromMap}
            onSearchArea={handleSearchArea}
            onViewCenterChange={setMapViewCenter}
          />
        </Suspense>
      </div>

      <div
        className={cn(
          'pointer-events-none absolute right-3 bottom-[calc(var(--ps-sheet-height,38svh)+0.75rem)] z-30 flex flex-col gap-2 lg:top-4 lg:right-4 lg:bottom-auto lg:flex',
          sheetExpanded && 'hidden lg:flex',
        )}
      >
        <button
          type="button"
          className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-[0_4px_18px_rgba(15,23,42,0.18)] transition-colors hover:bg-slate-50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
          aria-label={locating ? 'Locating…' : 'Use my location'}
          title="Use my location"
          disabled={locating}
          onClick={() => void handleLocateClick()}
        >
          <LocateFixed aria-hidden="true" className={cn('size-5', locating && 'animate-pulse')} />
        </button>
        <button
          type="button"
          className="pointer-events-auto inline-flex size-11 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-[0_4px_18px_rgba(15,23,42,0.18)] transition-colors hover:bg-slate-50 hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label="What the availability labels mean"
          title="Availability labels"
          onClick={() => setLegendOpen(true)}
        >
          <Info aria-hidden="true" className="size-5" />
        </button>
      </div>

      <div className="pointer-events-none absolute inset-0 z-20 lg:pointer-events-auto lg:inset-y-3 lg:right-auto lg:left-3 lg:flex lg:w-[400px] lg:flex-col lg:overflow-hidden lg:rounded-[22px] lg:border lg:border-slate-200/80 lg:bg-white/95 lg:shadow-[0_8px_40px_rgba(15,23,42,0.18)] lg:backdrop-blur-xl">
        <div className="pointer-events-auto p-3 pb-0 lg:p-4 lg:pb-0">
          <header className="mb-2.5 flex items-center justify-between gap-2 px-0.5 lg:mb-3">
            <Link
              to={routes.home}
              className="inline-flex items-center gap-2 rounded-full bg-white/95 py-1.5 pr-3.5 pl-2 shadow-sm backdrop-blur lg:bg-transparent lg:p-0 lg:shadow-none"
              aria-label="PharmaSpot home"
            >
              <BrandMark className="size-7 lg:size-8" />
              <span className="flex flex-col leading-tight">
                <span className="text-[15px] font-bold tracking-[-0.02em] text-slate-900">
                  PharmaSpot
                </span>
                <span className="hidden text-[10px] font-medium text-slate-500 sm:block">
                  Reported by pharmacies · call ahead
                </span>
              </span>
            </Link>
            <span className="hidden rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary lg:inline-flex">
              Map-first search
            </span>
          </header>

          <div className="rounded-[22px] border border-slate-200/80 bg-white/95 p-2 shadow-[0_8px_30px_rgba(15,23,42,0.16)] backdrop-blur-xl lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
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

            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="customer-filters"
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  filtersOpen
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                )}
                onClick={() => setFiltersOpen((current) => !current)}
              >
                <SlidersHorizontal aria-hidden="true" className="size-3.5" />
                Filters
                {filtersOpen ? (
                  <ChevronUp aria-hidden="true" className="size-3.5" />
                ) : (
                  <ChevronDown aria-hidden="true" className="size-3.5" />
                )}
              </button>

              <button
                type="button"
                className="inline-flex h-9 shrink-0 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                onClick={() => setFiltersOpen(true)}
              >
                Within {radius} km
              </button>

              {preferred ? (
                <button
                  type="button"
                  aria-pressed={onlyAtPreferred}
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                    onlyAtPreferred
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  )}
                  onClick={() => setOnlyAtPreferred((current) => !current)}
                >
                  Only my pharmacy
                </button>
              ) : null}

              {locationLabel ? (
                <span className="hidden h-9 max-w-48 shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-3 text-xs font-medium text-slate-600 sm:inline-flex">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">{locationLabel}</span>
                </span>
              ) : null}
            </div>
          </div>

          {gpsError ? (
            <div
              role="alert"
              className="pointer-events-auto mt-2 rounded-2xl border border-amber-200 bg-amber-50/95 p-3 shadow-[0_8px_30px_rgba(15,23,42,0.14)] backdrop-blur-xl"
            >
              <p className="text-xs leading-relaxed text-amber-950">{gpsError}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-full px-3.5 text-xs font-semibold"
                  onClick={handleUseMapCentre}
                >
                  <MapPin aria-hidden="true" />
                  Use map centre
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-full border-amber-300 bg-white px-3.5 text-xs font-semibold"
                  disabled={locating}
                  onClick={() => void handleLocateClick()}
                >
                  <LocateFixed aria-hidden="true" />
                  {locating ? 'Locating…' : 'Try again'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-9 rounded-full px-3 text-xs font-semibold"
                  onClick={() => {
                    setFiltersOpen(true)
                    setManualOpen(true)
                  }}
                >
                  More options
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {filtersOpen ? (
          <div
            id="customer-filters"
            className="pointer-events-auto mx-3 mt-2 max-h-[50svh] overflow-y-auto rounded-2xl border border-slate-200/80 bg-white/95 p-3.5 shadow-[0_8px_30px_rgba(15,23,42,0.16)] backdrop-blur-xl lg:static lg:mx-0 lg:mt-0 lg:max-h-none lg:shrink-0 lg:overflow-visible lg:rounded-none lg:border-x-0 lg:border-t lg:border-b-0 lg:border-slate-200 lg:bg-slate-50/70 lg:p-4 lg:shadow-none lg:backdrop-blur-none"
          >
            <LocationControls
              point={point}
              area={area}
              radius={radius}
              radiusOptions={radiusOptions}
              onAreaSelected={handleAreaSelected}
              onCoordinatesEntered={handleCoordinatesEntered}
              onRadiusChange={handleRadiusChange}
              onClearLocation={handleClearLocation}
              manualOpen={manualOpen}
              onManualOpenChange={setManualOpen}
            />
          </div>
        ) : null}

        <div
          className={cn(
            'pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-[26px] border-t border-slate-200/80 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.18)] lg:static lg:z-auto lg:min-h-0 lg:flex-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none',
            sheetExpanded ? 'max-h-[78svh]' : hasResultSheet ? 'max-h-[48svh]' : 'max-h-[38svh]',
            'lg:max-h-none',
          )}
        >
          <button
            type="button"
            aria-label={sheetExpanded ? 'Collapse results panel' : 'Expand results panel'}
            aria-expanded={sheetExpanded}
            className="mx-auto flex h-7 w-full shrink-0 items-center justify-center rounded-t-[26px] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none lg:hidden"
            onClick={() => setSheetExpanded((current) => !current)}
          >
            <span className="h-1.5 w-10 rounded-full bg-slate-300" />
          </button>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-4 lg:pt-3 lg:pb-4">
            {preferred ? (
              <div className="mb-3">
                <PreferredPharmacyCard
                  preferred={preferred}
                  onlyAtPreferred={onlyAtPreferred}
                  onToggleOnly={setOnlyAtPreferred}
                  onRemove={() => {
                    preferredHook.clear()
                    setOnlyAtPreferred(false)
                  }}
                />
              </div>
            ) : null}

            <section aria-label="Search results" aria-live="polite">
              {resultsContent}
            </section>

            {point ? (
              <div className="mt-5">
                <NearbyPharmacies point={{ lat: point.lat, lng: point.lng }} radiusKm={radius} />
              </div>
            ) : null}

            <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500">
              <p>PharmaSpot shows pharmacy-reported availability, never guarantees.</p>
              <Link
                className="font-medium underline underline-offset-4 hover:text-slate-800"
                to={routes.tenant}
              >
                Pharmacy portal
              </Link>
            </footer>
          </div>
        </div>
      </div>

      {legendOpen ? (
        <Suspense fallback={null}>
          <StatusLegendDialog open={legendOpen} onOpenChange={setLegendOpen} />
        </Suspense>
      ) : null}
    </main>
  )
}
