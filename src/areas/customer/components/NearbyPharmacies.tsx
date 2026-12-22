import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { useNearbyBranches } from '@/areas/customer/api/useNearbyBranches'
import { OpenNowBadge } from '@/areas/customer/components/OpenNowBadge'
import { formatDistance, phoneHref, shortAddress } from '@/areas/customer/model/discovery/format'
import { toApiError } from '@/shared/api/errors'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'

export function NearbyPharmacies({
  point,
  radiusKm,
}: {
  point: { lat: number; lng: number } | null
  radiusKm: number
}) {
  const [open, setOpen] = useState(false)
  const nearby = useNearbyBranches(point ?? { lat: 0, lng: 0 }, radiusKm, open && point !== null)

  if (!point) {
    return null
  }

  return (
    <section aria-labelledby="nearby-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="nearby-heading" className="text-base font-semibold">
            Browse nearby pharmacies
          </h2>
          <p className="text-xs text-muted-foreground">
            Pharmacies within {radiusKm} km of your current search point, closest first.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? 'Hide nearby pharmacies' : 'Browse nearby pharmacies'}
        </Button>
      </div>

      {open ? (
        nearby.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Looking for nearby pharmacies…
          </p>
        ) : nearby.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"
          >
            {toApiError(nearby.error).message}{' '}
            <button type="button" className="underline" onClick={() => void nearby.refetch()}>
              Try again
            </button>
          </div>
        ) : nearby.data.length === 0 ? (
          <EmptyState
            title="No pharmacies nearby"
            description="No active pharmacies were found within this radius. Try a wider radius or a different location."
          />
        ) : (
          <ul aria-label="Nearby pharmacies" className="grid gap-3 sm:grid-cols-2">
            {nearby.data.map((branch) => {
              const call = phoneHref(branch.phone)

              return (
                <li key={branch.id} className="space-y-2 rounded-xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-start gap-1.5 text-sm font-semibold">
                        <MapPin
                          aria-hidden="true"
                          className="mt-0.5 size-4 shrink-0 text-primary"
                        />
                        {branch.name}
                      </p>
                      <p className="text-xs text-muted-foreground">{branch.organization_name}</p>
                    </div>
                    <span className="shrink-0 text-xs font-semibold">
                      {formatDistance(branch.distance_km)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{shortAddress(branch)}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <OpenNowBadge isOpenNow={branch.is_open_now} />
                    <div className="flex gap-2">
                      {call ? (
                        <a className={buttonVariants({ size: 'sm', variant: 'ghost' })} href={call}>
                          Call
                        </a>
                      ) : null}
                      <Link
                        className={buttonVariants({ size: 'sm', variant: 'outline' })}
                        to={`/pharmacies/${encodeURIComponent(branch.id)}`}
                      >
                        View pharmacy
                      </Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )
      ) : null}
    </section>
  )
}
