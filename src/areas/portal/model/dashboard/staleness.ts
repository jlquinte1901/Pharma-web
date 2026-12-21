import { formatDistanceToNowStrict, isValid, parseISO } from 'date-fns'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'

function parseConfirmedAt(lastConfirmedAt: string | null): Date | null {
  if (!lastConfirmedAt) {
    return null
  }

  try {
    const date = parseISO(lastConfirmedAt)

    return isValid(date) ? date : null
  } catch {
    return null
  }
}

function confirmedTime(lastConfirmedAt: string | null): number | null {
  return parseConfirmedAt(lastConfirmedAt)?.getTime() ?? null
}

/**
 * Never-confirmed items are the most stale, followed by the oldest
 * confirmation timestamp. Ties are broken by item name for a stable order.
 */
export function stalenessSortValue(lastConfirmedAt: string | null): number {
  return confirmedTime(lastConfirmedAt) ?? Number.NEGATIVE_INFINITY
}

export function isNeverConfirmed(lastConfirmedAt: string | null): boolean {
  return confirmedTime(lastConfirmedAt) === null
}

export function sortByStaleness<T extends { item: InventoryItem }>(rows: T[]): T[] {
  return [...rows].sort((left, right) => {
    const timeDifference =
      stalenessSortValue(left.item.last_stock_confirmed_at) -
      stalenessSortValue(right.item.last_stock_confirmed_at)

    if (timeDifference !== 0) {
      return timeDifference
    }

    return left.item.local_name.localeCompare(right.item.local_name)
  })
}

export function lastConfirmedDescription(lastConfirmedAt: string | null): string {
  const date = parseConfirmedAt(lastConfirmedAt)

  if (!date) {
    return 'Never confirmed'
  }

  return `Last confirmed ${formatDistanceToNowStrict(date)} ago`
}

export function confirmedOverdueDays(
  lastConfirmedAt: string | null,
  now = Date.now(),
): number | null {
  const confirmed = confirmedTime(lastConfirmedAt)

  if (confirmed === null) {
    return null
  }

  return Math.max(0, Math.floor((now - confirmed) / 86_400_000))
}
