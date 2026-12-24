import { BookmarkCheck, Phone, X } from 'lucide-react'
import type { PreferredPharmacy } from '@/areas/customer/model/preferredPharmacy'
import { formatGeneratedAt, phoneHref } from '@/areas/customer/model/discovery/format'

export function PreferredPharmacyCard({
  preferred,
  onlyAtPreferred,
  onToggleOnly,
  onRemove,
}: {
  preferred: PreferredPharmacy
  onlyAtPreferred: boolean
  onToggleOnly: (next: boolean) => void
  onRemove: () => void
}) {
  const call = phoneHref(preferred.phone)

  return (
    <section
      aria-labelledby="preferred-pharmacy-heading"
      className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.07] via-white to-white p-3.5 shadow-sm"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <BookmarkCheck aria-hidden="true" className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
            <span id="preferred-pharmacy-heading">Your pharmacy</span>
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">{preferred.name}</p>
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-500">{preferred.address}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {call ? (
              <a
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                href={call}
              >
                <Phone aria-hidden="true" className="size-3" />
                Call {preferred.phone}
              </a>
            ) : null}
            <span className="text-[10px] text-slate-400">
              Saved {formatGeneratedAt(preferred.savedAt) ?? preferred.savedAt} · contact details
              only
            </span>
          </div>
        </div>
        <button
          type="button"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white hover:text-slate-700 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label="Remove saved pharmacy"
          title="Remove saved pharmacy"
          onClick={onRemove}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={onlyAtPreferred}
        className="mt-3 flex min-h-10 w-full items-center justify-between gap-3 rounded-xl border border-primary/15 bg-white/80 px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={() => onToggleOnly(!onlyAtPreferred)}
      >
        <span>Only at my pharmacy ({preferred.name})</span>
        <span
          aria-hidden="true"
          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
            onlyAtPreferred ? 'bg-primary' : 'bg-slate-300'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${
              onlyAtPreferred ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </span>
      </button>
    </section>
  )
}
