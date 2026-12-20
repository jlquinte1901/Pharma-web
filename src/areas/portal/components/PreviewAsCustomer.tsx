import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import { DisclaimerBanner } from '@/shared/ui/disclaimer-banner'
import { StockStatus } from '@/shared/ui/stock-status'

export function PreviewAsCustomer({ item }: { item: InventoryItem }) {
  const visible = item.is_published && item.match_status === 'confirmed'
  const availability = item.availability ?? 'not_listed'

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Preview as customer</p>
          <p className="text-xs text-muted-foreground">
            This mirrors the public listing. Exact quantities are never shown.
          </p>
        </div>
        <span
          data-status={visible ? 'published' : 'unpublished'}
          className={
            visible
              ? 'rounded-full bg-status-in-stock/10 px-2.5 py-1 text-xs font-medium text-status-in-stock'
              : 'rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground'
          }
        >
          {visible ? 'Published' : 'Not public'}
        </span>
      </div>

      <div className="rounded-lg border bg-background p-4">
        <p className="text-base font-semibold">{item.local_name}</p>
        <p className="text-sm text-muted-foreground">
          {item.medicine?.label ?? 'Unmatched item'}
          {item.product ? ` · ${item.product.brand_name}` : ''}
        </p>
        <div className="mt-3">
          <StockStatus
            availability={availability}
            freshness={item.freshness}
            lastConfirmedAt={item.last_stock_confirmed_at}
          />
        </div>
        {item.price?.amount ? (
          <p className="mt-3 text-sm font-medium">₱{Number(item.price.amount).toFixed(2)}</p>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">Price not published</p>
        )}
      </div>

      {!item.is_published ? (
        <p className="text-xs text-muted-foreground">
          This item is not visible in public search until it is matched to the catalog and
          published.
        </p>
      ) : null}

      <DisclaimerBanner />
    </section>
  )
}
