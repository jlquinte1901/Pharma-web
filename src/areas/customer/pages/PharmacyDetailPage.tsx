import { useEffect, useState } from 'react'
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
import { ReportInaccuracyDialog } from '@/areas/customer/components/ReportInaccuracyDialog'
import { usePreferredPharmacy } from '@/areas/customer/hooks/usePreferredPharmacy'
import { recordEngagement } from '@/shared/lib/engagement'
import { usePublicBranch } from '@/areas/customer/api/usePublicBranch'
import { CustomerHeader } from '@/areas/customer/components/CustomerHeader'
import { HoursTable } from '@/areas/customer/components/HoursTable'
import { OpenNowBadge } from '@/areas/customer/components/OpenNowBadge'
import {
  asAvailability,
  asFreshness,
  availabilityExplanation,
  detailMedicine,
  directionsUrl,
  formatAddressLines,
  formatGeneratedAt,
  formatPrice,
  phoneHref,
} from '@/areas/customer/model/discovery/format'
import { ApiError, toApiError } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { DisclaimerBanner } from '@/shared/ui/disclaimer-banner'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { StockStatus } from '@/shared/ui/stock-status'

const BACK_PARAMS = ['q', 'strength', 'form', 'radius', 'area'] as const

function DetailSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <span className="sr-only">Loading pharmacy details…</span>
      <div aria-hidden="true" className="space-y-2">
        <div className="h-3 w-32 animate-pulse rounded bg-muted" />
        <div className="h-7 w-64 max-w-full animate-pulse rounded bg-muted" />
        <div className="h-5 w-24 animate-pulse rounded-full bg-muted" />
      </div>
      {[0, 1, 2].map((block) => (
        <div key={block} aria-hidden="true" className="space-y-2 rounded-xl border bg-card p-4">
          <div className="h-4 w-40 animate-pulse rounded bg-muted" />
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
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
  const [reportOpen, setReportOpen] = useState(false)
  const [saveNotice, setSaveNotice] = useState<string | null>(null)
  const detailId = branch.data?.data.id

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
            <Link className={buttonVariants()} to={backTo}>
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

  const detail = branch.data?.data
  const availability = asAvailability(detail?.availability)
  const freshness = asFreshness(detail?.freshness)
  const price = formatPrice(detail?.price ?? null)
  const callHref = phoneHref(detail?.phone ?? null)
  const medicineLine = detail ? detailMedicine(detail) : null

  return (
    <main className="min-h-svh bg-background">
      <CustomerHeader />

      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground underline underline-offset-4"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to results
        </Link>

        {branch.isPending ? (
          <DetailSkeleton />
        ) : branch.isError || !detail ? (
          errorContent(branch.error)
        ) : (
          <>
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                {detail.organization_name}
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">{detail.name}</h1>
              <div className="flex flex-wrap items-center gap-2">
                <OpenNowBadge isOpenNow={detail.is_open_now} />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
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
                <p role="status" className="text-xs text-muted-foreground">
                  {saveNotice}
                </p>
              ) : null}
            </div>

            {medicineId && detail.medicine ? (
              <section
                aria-labelledby="availability-heading"
                className="space-y-3 rounded-xl border bg-card p-4"
              >
                <h2 id="availability-heading" className="text-sm font-semibold">
                  Reported availability
                </h2>
                <p className="text-sm font-medium">{medicineLine}</p>
                <StockStatus
                  availability={medicineId ? availability : 'not_listed'}
                  freshness={freshness}
                  lastConfirmedAt={detail.last_confirmed_at}
                />
                <p className="text-xs text-muted-foreground">
                  {availabilityExplanation(availability)}
                </p>
                {price ? (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Reported price: </span>
                    <span className="font-semibold">{price}</span>
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Availability and price are reported by the pharmacy and can change. Call before
                  travelling.
                </p>
                {detail.listing ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setReportOpen(true)}
                  >
                    <Flag aria-hidden="true" />
                    Report inaccurate info
                  </Button>
                ) : null}
              </section>
            ) : (
              <Alert>
                <AlertDescription>
                  Open this page from search results to see this pharmacy&apos;s reported
                  availability for a medicine.
                </AlertDescription>
              </Alert>
            )}

            <section
              aria-labelledby="location-heading"
              className="space-y-3 rounded-xl border bg-card p-4"
            >
              <h2 id="location-heading" className="text-sm font-semibold">
                Location and contact
              </h2>
              <address className="space-y-0.5 text-sm not-italic">
                {formatAddressLines(detail.address).map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </address>
              <p className="text-xs text-muted-foreground">
                {detail.location_verification === 'verified'
                  ? 'Location verified by a PharmaSpot admin.'
                  : 'Location declared by the pharmacy — not independently verified.'}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  className={buttonVariants({ variant: 'outline' })}
                  href={directionsUrl(detail)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Navigation aria-hidden="true" />
                  Directions
                </a>
                {callHref ? (
                  <a className={buttonVariants({ variant: 'outline' })} href={callHref}>
                    <Phone aria-hidden="true" />
                    Call {detail.phone}
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">No phone number listed.</span>
                )}
              </div>
            </section>

            <section
              aria-labelledby="hours-heading"
              className="space-y-3 rounded-xl border bg-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="hours-heading" className="text-sm font-semibold">
                  Opening hours
                </h2>
                <OpenNowBadge isOpenNow={detail.is_open_now} />
              </div>
              <HoursTable hours={detail.hours} />
            </section>

            <DisclaimerBanner text={branch.data?.disclaimer} />

            {formatGeneratedAt(branch.data?.generated_at) ? (
              <p className="text-xs text-muted-foreground">
                Information as of {formatGeneratedAt(branch.data?.generated_at)}.
              </p>
            ) : null}

            <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
              <p>PharmaSpot shows pharmacy-reported availability, never guarantees.</p>
              <Link
                className="underline underline-offset-4 hover:text-foreground"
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
          </>
        )}
      </div>
    </main>
  )
}

export default PharmacyDetailPage
