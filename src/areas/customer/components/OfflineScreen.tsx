import type { PreferredPharmacy } from '@/areas/customer/model/preferredPharmacy'
import { formatGeneratedAt, phoneHref } from '@/areas/customer/model/discovery/format'

export function OfflineScreen({ preferred }: { preferred: PreferredPharmacy | null }) {
  const call = phoneHref(preferred?.phone ?? null)

  return (
    <section
      role="alert"
      className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
      aria-labelledby="offline-heading"
    >
      <div>
        <h2 id="offline-heading" className="text-base font-semibold text-slate-900">
          You&apos;re offline
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          Availability can&apos;t be checked without a connection. We never show saved or old
          inventory while offline.
        </p>
      </div>

      {preferred ? (
        <div className="space-y-1 rounded-xl border border-amber-200/80 bg-white p-3">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Your pharmacy
          </p>
          <p className="text-sm font-semibold text-slate-900">{preferred.name}</p>
          <p className="text-xs text-slate-500">{preferred.address}</p>
          {call ? (
            <a
              className="inline-flex min-h-9 items-center text-xs font-semibold text-primary underline underline-offset-4"
              href={call}
            >
              Call {preferred.phone}
            </a>
          ) : null}
          <p className="text-xs leading-relaxed text-slate-500">
            Saved on {formatGeneratedAt(preferred.savedAt) ?? preferred.savedAt}; availability
            unavailable offline. Call them to confirm stock.
          </p>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-slate-500">
          Save a pharmacy as “Your pharmacy” while online to see its contact details here when you
          are offline.
        </p>
      )}
    </section>
  )
}
