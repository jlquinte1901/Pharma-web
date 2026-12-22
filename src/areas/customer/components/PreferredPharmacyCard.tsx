import type { PreferredPharmacy } from '@/areas/customer/model/preferredPharmacy'
import { formatGeneratedAt } from '@/areas/customer/model/discovery/format'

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
  return (
    <section
      aria-labelledby="preferred-pharmacy-heading"
      className="space-y-2 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="preferred-pharmacy-heading" className="text-sm font-semibold">
            Your pharmacy
          </h2>
          <p className="text-base font-semibold">{preferred.name}</p>
          <p className="text-xs text-muted-foreground">{preferred.address}</p>
          {preferred.phone ? (
            <a
              className="text-xs text-primary underline underline-offset-4"
              href={`tel:${preferred.phone.replace(/[^\d+]/g, '')}`}
            >
              Call {preferred.phone}
            </a>
          ) : null}
          <p className="text-[11px] text-muted-foreground">
            Saved on {formatGeneratedAt(preferred.savedAt) ?? preferred.savedAt}. Only these contact
            details are stored locally — never stock counts.
          </p>
        </div>
        <button
          type="button"
          className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
          onClick={onRemove}
        >
          Remove saved pharmacy
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={onlyAtPreferred}
          onChange={(event) => onToggleOnly(event.target.checked)}
        />
        Only at my pharmacy ({preferred.name})
      </label>
    </section>
  )
}
