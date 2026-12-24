import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Flag,
  Navigation,
  Phone,
  RefreshCw,
} from 'lucide-react'
import { DirectionsPanel } from '@/areas/customer/components/DirectionsPanel'
import { ReportInaccuracyDialog } from '@/areas/customer/components/ReportInaccuracyDialog'
import { useDirections } from '@/areas/customer/api/useDirections'
import { usePreferredPharmacy } from '@/areas/customer/hooks/usePreferredPharmacy'
import { useLocateMe } from '@/areas/customer/hooks/useLocateMe'
import { recordEngagement } from '@/shared/lib/engagement'
import { usePublicBranch } from '@/areas/customer/api/usePublicBranch'
import { HoursTable } from '@/areas/customer/components/HoursTable'
import { OpenNowBadge } from '@/areas/customer/components/OpenNowBadge'
import {
  asAvailability,
  asFreshness,
  availabilityExplanation,
  detailMedicine,
  formatAddressLines,
  formatGeneratedAt,
  formatPrice,
  phoneHref,
} from '@/areas/customer/model/discovery/format'
import type { TravelMode } from '@/areas/customer/model/discovery/directions'
import type { GeocodeResult } from '@/areas/customer/model/discovery/types'
import {
  DEFAULT_MAP_CENTER,
  activeLocationLabel,
  useOptionalCustomerLocation,
} from '@/areas/customer/model/location'
import { ApiError, toApiError } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { BrandMark } from '@/shared/ui/brand-mark'
import { Button, buttonVariants } from '@/shared/ui/button'
import { DisclaimerBanner } from '@/shared/ui/disclaimer-banner'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { StockStatus } from '@/shared/ui/stock-status'

const PharmacyLocationMap = lazy(() => import('@/areas/customer/components/PharmacyLocationMap'))

const BACK_PARAMS = ['q', 'strength', 'form', 'radius', 'area'] as const
const MOBILE_SHEET_HEIGHT = '74svh'

function MapLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#e8eef2]">
      <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm">
        Loading map…
      </span>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading pharmacy details…</span>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-3 w-32 animate-pulse rounded-full bg-slate-200" />
        <div className="h-7 w-64 max-w-full animate-pulse rounded-full bg-slate-200" />
        <div className="h-6 w-32 animate-pulse rounded-full bg-slate-100" />
      </div>
      {[0, 1, 2].map((block) => (
        <div
          key={block}
          aria-hidden="true"
          className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <div className="h-4 w-40 animate-pulse rounded-full bg-slate-200" />
          <div className="h-3 w-full animate-pulse rounded-full bg-slate-100" />
          <div className="h-3 w-2/3 animate-pulse rounded-full bg-slate-100" />
        </div>
      ))}
    </div>
  )
}

export function PharmacyDetailPage() {
  const { branchId = '' } = useParams()
  const [searchParams] = useSearchParams()
  const medicineId = searchParams.get('medicine_id')
  const branch = usePublicBranch(branchId, medicineId)
  const preferredHook = usePreferredPharmacy()
  const preferred = preferredHook.preferred
  const detail = branch.data?.data
  const locationContext = useOptionalCustomerLocation()
  const point = locationContext?.point ?? null
  const { locateMe, locating, error: locationError, clearError: clearLocationError } = useLocateMe()
  const [reportOpen, setReportOpen] = useState(false)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const [directionsOpen, setDirectionsOpen] = useState(false)
  const [travelMode, setTravelMode] = useState<TravelMode>('driving')
  const detailId = detail?.id
  const location = detail?.location
  const destination =
    location &&
    location.lat !== null &&
    location.lng !== null &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng)
      ? { lat: location.lat, lng: location.lng }
      : null
  const mapCenter = destination ?? DEFAULT_MAP_CENTER
  const directions = useDirections({
    origin: point ? { lat: point.lat, lng: point.lng } : null,
    destination,
    destinationName: detail?.name ?? 'pharmacy',
    mode: travelMode,
    enabled: directionsOpen,
  })
  const originLabel = point ? activeLocationLabel(point, '') : null

  useEffect(() => {
    if (detailId) {
      recordEngagement()
    }
  }, [detailId])

  const backSearch = new URLSearchParams()

  for (const key of BACK_PARAMS) {
    const value = searchParams.get(key)

    if (value) {
      backSearch.set(key, value)
    }
  }

  const backTo = backSearch.toString() ? `/?${backSearch.toString()}` : '/'

  function errorContent(error: unknown) {
    const apiError = error instanceof ApiError ? error : toApiError(error)

    if (apiError.status === 404) {
      return (
        <EmptyState
          title="Pharmacy not found"
          description="This pharmacy may have been removed or is no longer active in PharmaSpot."
          action={
            <Link className={buttonVariants({ className: 'h-10 rounded-full px-4' })} to={backTo}>
              Back to search
            </Link>
          }
        />
      )
    }

    if (apiError.status === 429) {
      return (
        <EmptyState
          title="Too many requests right now"
          description="Please wait a moment before loading this pharmacy again."
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void branch.refetch()}>
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          }
        />
      )
    }

    return (
      <ErrorState
        title="We could not load this pharmacy"
        message={apiError.message}
        requestId={apiError.requestId}
        onRetry={() => void branch.refetch()}
      />
    )
  }

  const availability = asAvailability(detail?.availability)
  const freshness = asFreshness(detail?.freshness)
  const price = formatPrice(detail?.price ?? null)
  const callHref = phoneHref(detail?.phone ?? null)
  const medicineLine = detail ? detailMedicine(detail) : null

  function openDirections() {
    setDirectionsOpen(true)
    clearLocationError()

    if (locationContext && !locationContext.point) {
      void findStartingPoint()
    }
  }

  async function findStartingPoint() {
    const coords = await locateMe()

    if (coords && locationContext) {
      locationContext.setPoint({ ...coords, origin: 'gps', label: null })
    }
  }

  function handleStartingArea(result: GeocodeResult) {
    locationContext?.setPoint({
      lat: result.lat,
      lng: result.lng,
      origin: 'area',
      label: result.label.slice(0, 200),
    })
    clearLocationError()
  }

  function handleChangeStartingPoint() {
    locationContext?.clearPoint()
    clearLocationError()
  }

  const availabilityTone =
    availability === 'out_of_stock'
      ? 'border-status-out/25 bg-status-out/[0.045]'
      : availability === 'not_listed'
        ? 'border-slate-200 bg-slate-50'
        : freshness === 'fresh'
          ? 'border-primary/25 bg-primary/[0.045]'
          : 'border-status-low/30 bg-status-low/[0.055]'

  const pageStyle = { '--ps-sheet-height': MOBILE_SHEET_HEIGHT } as CSSProperties

  return (
    <main
      className="relative h-svh w-full overflow-hidden bg-[#e8eef2] text-slate-900"
      style={pageStyle}
    >
      <div className="absolute inset-0">
        <Suspense fallback={<MapLoading />}>
          <PharmacyLocationMap
            branch={detail ?? null}
            center={mapCenter}
            origin={directionsOpen && point ? { lat: point.lat, lng: point.lng } : null}
            routeGeometry={directionsOpen ? (directions.data?.geometry ?? null) : null}
          />
        </Suspense>
      </div>

      <header className="pointer-events-auto absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 p-3 lg:right-auto lg:left-3 lg:w-[420px] lg:p-4 lg:pb-0">
        {directionsOpen ? (
          <button
            type="button"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3.5 text-sm font-semibold text-slate-700 shadow-[0_4px_18px_rgba(15,23,42,0.16)] backdrop-blur transition-colors hover:bg-white hover:text-slate-900 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            onClick={() => setDirectionsOpen(false)}
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to pharmacy
          </button>
        ) : (
          <Link
            to={backTo}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-3.5 text-sm font-semibold text-slate-700 shadow-[0_4px_18px_rgba(15,23,42,0.16)] backdrop-blur transition-colors hover:bg-white hover:text-slate-900 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            Back to results
          </Link>
        )}
        <Link
          to={routes.home}
          className="inline-flex items-center gap-2 rounded-full bg-white/95 py-1.5 pr-3.5 pl-2 shadow-[0_4px_18px_rgba(15,23,42,0.16)] backdrop-blur"
          aria-label="PharmaSpot home"
        >
          <BrandMark className="size-7" />
          <span className="text-sm font-bold tracking-[-0.02em] text-slate-900">PharmaSpot</span>
        </Link>
      </header>

      <div className="pointer-events-none absolute inset-0 z-20 lg:pointer-events-auto lg:inset-y-3 lg:right-auto lg:left-3 lg:flex lg:w-[420px] lg:flex-col lg:overflow-hidden lg:rounded-[22px] lg:border lg:border-slate-200/80 lg:bg-white/95 lg:shadow-[0_8px_40px_rgba(15,23,42,0.18)] lg:backdrop-blur-xl">
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 flex max-h-[74svh] flex-col rounded-t-[26px] border-t border-slate-200/80 bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.18)] lg:static lg:z-auto lg:min-h-0 lg:max-h-none lg:flex-1 lg:rounded-none lg:border-0 lg:bg-transparent lg:pt-[4.5rem] lg:shadow-none">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:px-5 lg:pt-0 lg:pb-5">
            {branch.isPending ? (
              <DetailSkeleton />
            ) : branch.isError || !detail ? (
              errorContent(branch.error)
            ) : directionsOpen ? (
              <DirectionsPanel
                destinationName={detail.name}
                hasDestinationCoordinates={destination !== null}
                originLabel={originLabel}
                route={directions.data}
                mode={travelMode}
                onModeChange={setTravelMode}
                isLoading={directions.isLoading}
                error={directions.isError ? directions.error : null}
                onRetry={() => void directions.refetch()}
                locating={locating}
                locationError={locationError}
                onUseMyLocation={() => void findStartingPoint()}
                onSelectArea={handleStartingArea}
                onChangeStartingPoint={locationContext ? handleChangeStartingPoint : undefined}
              />
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold tracking-widest text-primary uppercase">
                    {detail.organization_name}
                  </p>
                  <h1 className="text-[24px] leading-[1.15] font-semibold tracking-[-0.03em] text-slate-900">
                    {detail.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <OpenNowBadge isOpenNow={detail.is_open_now} />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-9 rounded-full border-slate-200 bg-white px-3.5 text-xs font-semibold"
                      disabled={preferred?.id === detail.id}
                      onClick={() => {
                        preferredHook.save({
                          id: detail.id,
                          name: detail.name,
                          address: formatAddressLines(detail.address).join(', '),
                          phone: detail.phone,
                          savedAt: new Date().toISOString(),
                        })
                        setSaveNotice(
                          `${detail.name} is now “Your pharmacy”. Only its contact details are saved on this device.`,
                        )
                      }}
                    >
                      {preferred?.id === detail.id ? (
                        <BookmarkCheck aria-hidden="true" />
                      ) : (
                        <Bookmark aria-hidden="true" />
                      )}
                      {preferred?.id === detail.id ? 'Saved as my pharmacy' : 'Save as my pharmacy'}
                    </Button>
                  </div>
                  {saveNotice ? (
                    <p role="status" className="text-xs leading-relaxed text-slate-500">
                      {saveNotice}
                    </p>
                  ) : null}
                </div>

                {medicineId && detail.medicine ? (
                  <section
                    aria-labelledby="availability-heading"
                    className={cn(
                      'relative overflow-hidden rounded-2xl border p-4 shadow-sm',
                      availabilityTone,
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2
                        id="availability-heading"
                        className="text-[11px] font-semibold tracking-widest text-slate-500 uppercase"
                      >
                        Reported availability
                      </h2>
                      {price ? (
                        <p className="text-sm whitespace-nowrap">
                          <span className="text-[11px] text-slate-500">Reported price: </span>
                          <span className="font-semibold text-slate-900">{price}</span>
                        </p>
                      ) : null}
                    </div>
                    <p className="mt-2 text-base font-semibold tracking-[-0.01em] text-slate-900">
                      {medicineLine}
                    </p>
                    <div className="mt-2">
                      <StockStatus
                        availability={medicineId ? availability : 'not_listed'}
                        freshness={freshness}
                        lastConfirmedAt={detail.last_confirmed_at}
                      />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {availabilityExplanation(availability)}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                      Availability and price are reported by the pharmacy and can change. Call
                      before travelling.
                    </p>
                    {detail.listing ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="mt-3 h-10 rounded-full border-slate-300 bg-white px-4 text-xs font-semibold"
                        onClick={() => setReportOpen(true)}
                      >
                        <Flag aria-hidden="true" />
                        Report inaccurate info
                      </Button>
                    ) : null}
                  </section>
                ) : (
                  <Alert className="rounded-2xl">
                    <AlertDescription>
                      Open this page from search results to see this pharmacy&apos;s reported
                      availability for a medicine.
                    </AlertDescription>
                  </Alert>
                )}

                <section
                  aria-labelledby="location-heading"
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <h2 id="location-heading" className="text-sm font-semibold text-slate-900">
                    Location and contact
                  </h2>
                  <address className="space-y-0.5 text-sm leading-relaxed text-slate-700 not-italic">
                    {formatAddressLines(detail.address).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </address>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    {detail.location_verification === 'verified'
                      ? 'Location verified by a PharmaSpot admin.'
                      : 'Location declared by the pharmacy — not independently verified.'}
                  </p>

                  <div className="grid gap-2">
                    {callHref ? (
                      <a
                        className={buttonVariants({
                          className:
                            'h-11 w-full rounded-full px-4 text-sm font-semibold shadow-sm',
                        })}
                        href={callHref}
                      >
                        <Phone aria-hidden="true" />
                        Call {detail.phone}
                      </a>
                    ) : (
                      <span className="text-xs text-muted-foreground">No phone number listed.</span>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 w-full rounded-full border-slate-200 bg-white px-4 text-sm font-semibold"
                      onClick={openDirections}
                    >
                      <Navigation aria-hidden="true" />
                      Directions
                    </Button>
                  </div>
                </section>

                <section
                  aria-labelledby="hours-heading"
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 id="hours-heading" className="text-sm font-semibold text-slate-900">
                      Opening hours
                    </h2>
                    <OpenNowBadge isOpenNow={detail.is_open_now} />
                  </div>
                  <HoursTable hours={detail.hours} />
                </section>

                <DisclaimerBanner text={branch.data?.disclaimer} className="rounded-xl" />

                {formatGeneratedAt(branch.data?.generated_at) ? (
                  <p className="text-[11px] text-slate-500">
                    Information as of {formatGeneratedAt(branch.data?.generated_at)}.
                  </p>
                ) : null}

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 text-[11px] text-slate-500">
                  <p>PharmaSpot shows pharmacy-reported availability, never guarantees.</p>
                  <Link
                    className="font-medium underline underline-offset-4 hover:text-slate-800"
                    to={routes.tenant}
                  >
                    Pharmacy portal
                  </Link>
                </footer>

                {detail.listing ? (
                  <ReportInaccuracyDialog
                    open={reportOpen}
                    onClose={() => setReportOpen(false)}
                    publicListingId={detail.listing.id}
                    branchName={detail.name}
                  />
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

export default PharmacyDetailPage
