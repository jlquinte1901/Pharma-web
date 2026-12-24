import { AvailabilityBadge, UnknownAvailabilityBadge } from '@/shared/ui/availability-badge'
import { FreshnessLabel } from '@/shared/ui/freshness-label'

const ITEMS = [
  {
    label: 'Available',
    description: 'Reported in stock or low stock, with a recent confirmation.',
    badge: (
      <>
        <AvailabilityBadge availability="in_stock" />
        <FreshnessLabel freshness="fresh" />
      </>
    ),
  },
  {
    label: 'Confirmation overdue',
    description: 'Reported available, but the update is overdue — call ahead.',
    badge: (
      <>
        <AvailabilityBadge availability="low" />
        <FreshnessLabel freshness="overdue" />
      </>
    ),
  },
  {
    label: 'Availability unknown',
    description:
      'Listed without a trustworthy confirmation. We do not call it available without freshness.',
    badge: <UnknownAvailabilityBadge />,
  },
  {
    label: 'Reported out of stock',
    description: 'The pharmacy listed the medicine and reported zero stock.',
    badge: <AvailabilityBadge availability="out_of_stock" />,
  },
  {
    label: 'Not listed',
    description:
      'This pharmacy did not list the medicine. It may still be available — call to ask.',
    badge: <AvailabilityBadge availability="not_listed" />,
  },
]

export function StatusLegend() {
  return (
    <section aria-labelledby="status-legend-heading" className="space-y-4">
      <div>
        <h2 id="status-legend-heading" className="text-base font-semibold text-slate-900">
          What the availability labels mean
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Availability is reported by pharmacies, not measured by PharmaSpot. We never show exact
          stock counts.
        </p>
      </div>
      <ul className="grid gap-3">
        {ITEMS.map((item) => (
          <li
            key={item.label}
            className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
          >
            <div className="flex flex-wrap items-center gap-1.5">{item.badge}</div>
            <p className="text-sm font-semibold text-slate-800">{item.label}</p>
            <p className="text-xs leading-relaxed text-slate-500">{item.description}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
