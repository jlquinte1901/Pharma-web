import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { OpenNowBadge } from '@/areas/customer/components/OpenNowBadge'
import {
  asAvailability,
  formatDistance,
  formatPrice,
  shortAddress,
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

export function ResultCard({ result, detailTo, selected, onSelect }: ResultCardProps) {
  const availability = asAvailability(result.availability)
  const price = formatPrice(result.price)

  return (
    <article
      id={`result-${result.branch.id}`}
      data-testid={`result-card-${result.branch.id}`}
      data-rank-tier={result.rank_tier}
      aria-current={selected ? 'true' : undefined}
      className={cn(
        'rounded-xl border bg-card p-4 shadow-xs transition-shadow',
        selected && 'border-primary ring-2 ring-primary/30',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            title="Select on map"
            className="group inline-flex items-start gap-1.5 text-left"
            aria-label={`Select ${result.branch.name} on map`}
            onClick={onSelect}
          >
            <MapPin
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary group-hover:fill-primary/20"
            />
            <span className="text-sm leading-tight font-semibold group-hover:underline">
              {result.branch.name}
            </span>
          </button>
          <p className="mt-0.5 text-xs text-muted-foreground">{result.branch.organization_name}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-semibold whitespace-nowrap">
            {formatDistance(result.distance_km)}
          </span>
          <OpenNowBadge isOpenNow={result.is_open_now} />
        </div>
      </div>

      <div className="mt-3 space-y-1">
        <p className="text-sm font-medium">{result.medicine.label}</p>
        <p className="text-xs text-muted-foreground">
          {result.medicine.generic_name} · {result.medicine.strength || 'Strength not listed'} ·{' '}
          {result.medicine.dosage_form}
        </p>
        <p className="text-xs text-muted-foreground">
          {result.product
            ? `Brand: ${result.product.brand_name}${result.product.pack_label ? ` · ${result.product.pack_label}` : ''}`
            : 'Brand not reported'}
        </p>
      </div>

      <div className="mt-3 space-y-2">
        <StockStatus
          availability={availability}
          freshness={result.freshness}
          lastConfirmedAt={result.last_confirmed_at}
        />
        {price ? (
          <p className="text-sm">
            <span className="text-muted-foreground">Reported price: </span>
            <span className="font-semibold">{price}</span>
          </p>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="min-w-0 flex-1 text-xs text-muted-foreground">
          {shortAddress(result.branch)}
        </p>
        <Link
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
          to={detailTo}
          aria-label={`View details for ${result.branch.name}`}
        >
          View details
        </Link>
      </div>
    </article>
  )
}
