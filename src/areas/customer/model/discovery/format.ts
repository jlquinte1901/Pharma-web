import { format, isValid, parseISO } from 'date-fns'
import type {
  AvailabilityValue,
  BranchDetail,
  FreshnessValue,
  PublicBranch,
  PublicBranchAddress,
  PublicBranchHour,
  SearchResult,
} from '@/areas/customer/model/discovery/types'

export type TierMeta = {
  tier: number
  label: string
  description: string
}

const TIER_META: Record<number, TierMeta> = {
  1: {
    tier: 1,
    label: 'Available · recently confirmed',
    description: 'Reported in stock and confirmed within the freshness window.',
  },
  2: {
    tier: 2,
    label: 'Available · confirmation overdue',
    description: 'Reported in stock, but the stock update is overdue.',
  },
  3: {
    tier: 3,
    label: 'Availability unknown',
    description: 'Reported in stock, but not confirmed recently. Call ahead.',
  },
  4: {
    tier: 4,
    label: 'Reported out of stock',
    description: 'These pharmacies reported this medicine as out of stock.',
  },
  5: {
    tier: 5,
    label: 'Not listed',
    description: 'These pharmacies did not list this medicine.',
  },
}

export function tierMeta(tier: number): TierMeta {
  return (
    TIER_META[tier] ?? {
      tier,
      label: 'Other results',
      description: 'Additional pharmacies returned by the search.',
    }
  )
}

export type TierGroup = {
  tier: number
  meta: TierMeta
  items: SearchResult[]
}

/**
 * Groups results by the server-provided `rank_tier` while preserving the API
 * order inside each tier. The client never re-ranks results.
 */
export function groupByRankTier(results: SearchResult[]): TierGroup[] {
  const groups = new Map<number, SearchResult[]>()

  for (const result of results) {
    const current = groups.get(result.rank_tier)

    if (current) {
      current.push(result)
    } else {
      groups.set(result.rank_tier, [result])
    }
  }

  return Array.from(groups.entries())
    .sort(([left], [right]) => left - right)
    .map(([tier, items]) => ({ tier, meta: tierMeta(tier), items }))
}

export function asAvailability(value: string | null | undefined): AvailabilityValue {
  if (
    value === 'in_stock' ||
    value === 'low' ||
    value === 'out_of_stock' ||
    value === 'not_listed'
  ) {
    return value
  }

  return 'not_listed'
}

export function asFreshness(value: string | null | undefined): FreshnessValue | null {
  if (value === 'fresh' || value === 'overdue' || value === 'unknown') {
    return value
  }

  return null
}

export function availabilityExplanation(availability: AvailabilityValue): string {
  switch (availability) {
    case 'in_stock':
      return 'The pharmacy reported this medicine as in stock.'
    case 'low':
      return 'The pharmacy reported this medicine as low on stock.'
    case 'out_of_stock':
      return 'The pharmacy reported this medicine as out of stock. This is different from not listing it.'
    case 'not_listed':
      return 'This pharmacy has not listed this medicine in PharmaSpot. It may still be available — call to ask.'
  }
}

export function formatPrice(
  price: { amount: string | null; currency: string } | null,
): string | null {
  if (!price?.amount) {
    return null
  }

  const amount = Number(price.amount)

  if (!Number.isFinite(amount)) {
    return `${price.currency} ${price.amount}`
  }

  try {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: price.currency || 'PHP',
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${price.currency} ${price.amount}`
  }
}

export function formatDistance(distanceKm: number): string {
  if (!Number.isFinite(distanceKm)) {
    return 'Distance unavailable'
  }

  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))} m away`
  }

  return `${distanceKm.toFixed(1)} km away`
}

export function formatGeneratedAt(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  const date = parseISO(value)

  if (!isValid(date)) {
    return null
  }

  return format(date, 'MMM d, h:mm:ss a')
}

export function formatAddressLines(address: PublicBranchAddress): string[] {
  const lines: string[] = []

  const street = [address.line_1, address.line_2].filter(Boolean).join(', ')

  if (street) {
    lines.push(street)
  }

  const locality = [address.barangay, address.city_municipality, address.province]
    .filter(Boolean)
    .join(', ')

  if (locality) {
    lines.push([locality, address.postal_code].filter(Boolean).join(' '))
  }

  if (address.country) {
    lines.push(address.country)
  }

  return lines
}

export function shortAddress(branch: PublicBranch): string {
  return [branch.address.line_1, branch.address.city_municipality, branch.address.province]
    .filter(Boolean)
    .join(', ')
}

export function directionsUrl(branch: PublicBranch): string {
  const destination =
    branch.location?.lat !== null &&
    branch.location?.lat !== undefined &&
    branch.location?.lng !== null &&
    branch.location?.lng !== undefined
      ? `${branch.location.lat},${branch.location.lng}`
      : [branch.address.line_1, branch.address.city_municipality, branch.address.province]
          .filter(Boolean)
          .join(', ')

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

export function phoneHref(phone: string | null): string | null {
  if (!phone) {
    return null
  }

  const cleaned = phone.replace(/[^\d+]/g, '')

  return cleaned.length > 0 ? `tel:${cleaned}` : null
}

export const WEEKDAYS = [
  { day: 1, label: 'Monday' },
  { day: 2, label: 'Tuesday' },
  { day: 3, label: 'Wednesday' },
  { day: 4, label: 'Thursday' },
  { day: 5, label: 'Friday' },
  { day: 6, label: 'Saturday' },
  { day: 7, label: 'Sunday' },
] as const

export type DaySchedule = {
  day: number
  label: string
  shifts: string[]
}

export function groupPublicHours(hours: PublicBranchHour[]): DaySchedule[] {
  return WEEKDAYS.map(({ day, label }) => {
    const shifts = hours
      .filter(
        (hour) =>
          hour.day_of_week === day &&
          !hour.is_closed &&
          hour.opens_at !== null &&
          hour.closes_at !== null,
      )
      .sort((left, right) => (left.opens_at ?? '').localeCompare(right.opens_at ?? ''))
      .map((hour) => `${(hour.opens_at ?? '').slice(0, 5)}–${(hour.closes_at ?? '').slice(0, 5)}`)

    return { day, label, shifts }
  })
}

export type MarkerState = 'in_stock' | 'low' | 'unknown' | 'out_of_stock' | 'not_listed'

/**
 * Collapses availability + freshness into the marker state that matches the
 * four customer-facing states (available, unknown freshness, out of stock,
 * not listed).
 */
export function markerState(item: Pick<SearchResult, 'availability' | 'freshness'>): MarkerState {
  const availability = asAvailability(item.availability)

  if (availability === 'not_listed') {
    return 'not_listed'
  }

  if (availability === 'out_of_stock') {
    return 'out_of_stock'
  }

  if (item.freshness !== 'fresh' && item.freshness !== 'overdue') {
    return 'unknown'
  }

  return availability === 'low' ? 'low' : 'in_stock'
}

export function markerGlyph(state: MarkerState): string {
  switch (state) {
    case 'in_stock':
      return '✓'
    case 'low':
      return '!'
    case 'unknown':
      return '?'
    case 'out_of_stock':
      return '×'
    case 'not_listed':
      return '–'
  }
}

export function markerAriaLabel(state: MarkerState): string {
  switch (state) {
    case 'in_stock':
      return 'Available, recently confirmed'
    case 'low':
      return 'Low stock, recently confirmed'
    case 'unknown':
      return 'Availability unknown'
    case 'out_of_stock':
      return 'Reported out of stock'
    case 'not_listed':
      return 'Not listed'
  }
}

export function openNowLabel(isOpenNow: boolean | null | undefined): string {
  if (isOpenNow === true) {
    return 'Open now'
  }

  if (isOpenNow === false) {
    return 'Closed now'
  }

  return 'Hours not available'
}

export function resultMetaLine(result: SearchResult): string {
  const parts = [result.medicine.label]

  if (result.product) {
    parts.push(
      `${result.product.brand_name}${result.product.pack_label ? ` (${result.product.pack_label})` : ''}`,
    )
  }

  return parts.join(' · ')
}

export function detailMedicine(result: BranchDetail): string | null {
  if (!result.medicine) {
    return null
  }

  const parts = [result.medicine.label]

  if (result.product) {
    parts.push(
      `${result.product.brand_name}${result.product.pack_label ? ` (${result.product.pack_label})` : ''}`,
    )
  }

  return parts.join(' · ')
}
