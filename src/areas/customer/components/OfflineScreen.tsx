import type { PreferredPharmacy } from '@/areas/customer/model/preferredPharmacy'
import { formatGeneratedAt } from '@/areas/customer/model/discovery/format'

export function OfflineScreen({ preferred }: { preferred: PreferredPharmacy | null }) {
  return (
    <section
      role="alert"
      className="space-y-3 rounded-xl border border-dashed bg-card p-4"
      aria-labelledby="offline-heading"
    >
      <div>
        <h2 id="offline-heading" className="text-base font-semibold">
          You&apos;re offline
        </h2>
        <p className="text-sm text-muted-foreground">
          Availability can&apos;t be checked without a connection. We never show saved or old
          inventory while offline.
        </p>
      </div>

      {preferred ? (
        <div className="space-y-1 rounded-lg border bg-background p-3">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Your pharmacy
          </p>
          <p className="text-sm font-semibold">{preferred.name}</p>
          <p className="text-xs text-muted-foreground">{preferred.address}</p>
          {preferred.phone ? (
            <a
              className="text-xs underline underline-offset-4"
              href={`tel:${preferred.phone.replace(/[^\d+]/g, '')}`}
            >
              Call {preferred.phone}
            </a>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Saved on {formatGeneratedAt(preferred.savedAt) ?? preferred.savedAt}; availability
            unavailable offline. Call them to confirm stock.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Save a pharmacy as “Your pharmacy” while online to see its contact details here when you
          are offline.
        </p>
      )}
    </section>
  )
}
