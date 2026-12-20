import { formatDistanceToNowStrict, isValid, parseISO } from 'date-fns'
import { cn } from '@/shared/lib/utils'

export type FreshnessValue = 'fresh' | 'overdue' | 'unknown'

function relativeConfirmedTime(lastConfirmedAt: string | null | undefined): string | null {
  if (!lastConfirmedAt) {
    return null
  }

  const date = parseISO(lastConfirmedAt)

  if (!isValid(date)) {
    return null
  }

  return `${formatDistanceToNowStrict(date)} ago`
}

export function FreshnessLabel({
  freshness,
  lastConfirmedAt,
  className,
}: {
  freshness: FreshnessValue | null | undefined
  lastConfirmedAt?: string | null
  className?: string
}) {
  const relative = relativeConfirmedTime(lastConfirmedAt)

  if (freshness === 'fresh') {
    return (
      <span
        data-freshness="fresh"
        className={cn(
          'inline-flex items-center rounded-full bg-freshness-fresh px-2.5 py-1 text-xs font-medium text-white',
          className,
        )}
      >
        {relative ? `Updated ${relative}` : 'Updated recently'}
      </span>
    )
  }

  if (freshness === 'overdue') {
    return (
      <span
        data-freshness="overdue"
        className={cn(
          'inline-flex items-center rounded-full border border-freshness-overdue/50 px-2.5 py-1 text-xs font-medium text-freshness-overdue',
          className,
        )}
      >
        Update overdue{relative ? ` · confirmed ${relative}` : ''}
      </span>
    )
  }

  return (
    <span
      data-freshness="unknown"
      className={cn(
        'inline-flex items-center rounded-full border border-dashed border-freshness-unknown/60 px-2.5 py-1 text-xs font-medium text-freshness-unknown',
        className,
      )}
    >
      {relative ? `Not updated recently · last confirmed ${relative}` : 'Not updated recently'}
    </span>
  )
}
