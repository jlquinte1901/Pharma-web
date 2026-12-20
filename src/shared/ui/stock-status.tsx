import {
  AvailabilityBadge,
  UnknownAvailabilityBadge,
  type AvailabilityValue,
} from '@/shared/ui/availability-badge'
import { FreshnessLabel, type FreshnessValue } from '@/shared/ui/freshness-label'

type StockStatusProps = {
  availability: AvailabilityValue
  freshness: FreshnessValue | null
  lastConfirmedAt?: string | null
  showFreshness?: boolean
}

/**
 * Customer-facing status that keeps the four states visually distinct:
 * available (in stock/low), out of stock, not listed, and unknown freshness.
 */
export function StockStatus({
  availability,
  freshness,
  lastConfirmedAt,
  showFreshness = true,
}: StockStatusProps) {
  if (availability === 'not_listed') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <AvailabilityBadge availability="not_listed" />
      </div>
    )
  }

  if (availability === 'out_of_stock') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <AvailabilityBadge availability="out_of_stock" />
        {showFreshness ? (
          <FreshnessLabel freshness={freshness} lastConfirmedAt={lastConfirmedAt} />
        ) : null}
      </div>
    )
  }

  if (freshness !== 'fresh' && freshness !== 'overdue') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <UnknownAvailabilityBadge />
        {showFreshness ? (
          <FreshnessLabel freshness={freshness} lastConfirmedAt={lastConfirmedAt} />
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <AvailabilityBadge availability={availability} />
      {showFreshness ? (
        <FreshnessLabel freshness={freshness} lastConfirmedAt={lastConfirmedAt} />
      ) : null}
    </div>
  )
}
