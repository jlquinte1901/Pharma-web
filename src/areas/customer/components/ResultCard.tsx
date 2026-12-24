import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { OpenNowBadge } from '@/areas/customer/components/OpenNowBadge'
import {
  asAvailability,
  formatDistance,
  formatPrice,
  markerState,
  shortAddress,
  type MarkerState,
} from '@/areas/customer/model/discovery/format'
import type { SearchResult } from '@/areas/customer/model/discovery/types'
import { cn } from '@/shared/lib/utils'
import { buttonVariants } from '@/shared/ui/button'
import { StockStatus } from '@/shared/ui/stock-status'

type ResultCardProps = {
  result: SearchResult
  detailTo: string
  selected: boolean
  onSelect: () => void
}

const RAIL_CLASS: Record<MarkerState, string> = {
  in_stock: 'bg-status-in-stock',
  low: 'bg-status-low',
  unknown: 'bg-status-unknown',
  out_of_stock: 'bg-status-out',
  not_listed: 'bg-status-not-listed',
}

export function ResultCard({ result, detailTo, selected, onSelect }: ResultCardProps) {
  const availability = asAvailability(result.availability)
  const price = formatPrice(result.price)
  const state = markerState(result)

  return (
    <article
      id={`result-${result.branch.id}`}
      data-testid={`result-card-${result.branch.id}`}
      data-rank-tier={result.rank_tier}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-3.5 pl-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_6px_18px_rgba(15,23,42,0.05)] transition-all hover:-translate-y-px hover:border-slate-300 hover:shadow-[0_2px_4px_rgba(15,23,42,0.05),0_12px_26px_rgba(15,23,42,0.08)]',
        selected && 'border-primary/60 ring-2 ring-primary/25',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-0 left-0 w-1.5', RAIL_CLASS[state])}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            title="Select on map"
            className="group/name inline-flex items-start gap-1.5 rounded-md text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            aria-label={`Select ${result.branch.name} on map`}
            onClick={onSelect}
          >
            <MapPin
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary group-hover/name:fill-primary/15"
            />
            <span className="text-[15px] leading-snug font-semibold tracking-[-0.01em] text-slate-900 group-hover/name:underline">
              {result.branch.name}
            </span>
          </button>
          <p className="mt-0.5 pl-[1.375rem] text-xs text-slate-500">
            {result.branch.organization_name}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs font-semibold whitespace-nowrap text-slate-700">
            {formatDistance(result.distance_km)}
          </span>
          <OpenNowBadge isOpenNow={result.is_open_now} />
        </div>
      </div>

      <div className="mt-3 space-y-0.5 pl-[1.375rem]">
        <p className="text-sm font-medium text-slate-800">{result.medicine.label}</p>
        <p className="text-xs text-slate-500">
          {result.medicine.generic_name} · {result.medicine.strength || 'Strength not listed'} ·{' '}
          {result.medicine.dosage_form}
        </p>
        <p className="text-xs text-slate-500">
          {result.product
            ? `Brand: ${result.product.brand_name}${result.product.pack_label ? ` · ${result.product.pack_label}` : ''}`
            : 'Brand not reported'}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-[1.375rem]">
        <StockStatus
          availability={availability}
          freshness={result.freshness}
          lastConfirmedAt={result.last_confirmed_at}
        />
        {price ? (
          <p className="text-sm whitespace-nowrap">
            <span className="text-xs text-slate-500">Reported price: </span>
            <span className="font-semibold text-slate-900">{price}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 pl-[1.375rem]">
        <p className="min-w-0 flex-1 truncate text-xs text-slate-500">
          {shortAddress(result.branch)}
        </p>
        <Link
          className={buttonVariants({
            size: 'sm',
            variant: 'outline',
            className:
              'h-9 shrink-0 rounded-full border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50',
          })}
          to={detailTo}
          aria-label={`View details for ${result.branch.name}`}
        >
          View details
        </Link>
      </div>
    </article>
  )
}
