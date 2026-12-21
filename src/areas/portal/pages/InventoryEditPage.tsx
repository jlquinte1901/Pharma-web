import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useInventoryItem } from '@/areas/portal/api/inventoryQueries'
import { useUpdateInventoryItem } from '@/areas/portal/api/inventoryMutations'
import { CatalogMatchPanel } from '@/areas/portal/components/CatalogMatchPanel'
import { ConfirmStockButton } from '@/areas/portal/components/ConfirmStockButton'
import { InventoryItemForm } from '@/areas/portal/components/InventoryItemForm'
import { LowStockBadge } from '@/areas/portal/components/LowStockBadge'
import { MovementHistory } from '@/areas/portal/components/MovementHistory'
import { PreviewAsCustomer } from '@/areas/portal/components/PreviewAsCustomer'
import { StockAdjustmentDialog } from '@/areas/portal/components/StockAdjustmentDialog'
import { isLowStock } from '@/areas/portal/model/inventory/stock'
import { isNeverConfirmed } from '@/areas/portal/model/dashboard/staleness'
import { toApiError } from '@/shared/api/errors'
import { workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { FreshnessLabel } from '@/shared/ui/freshness-label'

export function InventoryEditPage() {
  const { organizationId = '', branchId = '', itemId = '' } = useParams()
  const item = useInventoryItem(organizationId, branchId, itemId)
  const updateItem = useUpdateInventoryItem(organizationId, branchId, itemId)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const basePath = workspacePath(organizationId, branchId)

  if (item.isPending) {
    return <p className="text-sm text-muted-foreground">Loading item…</p>
  }

  if (item.isError) {
    const error = toApiError(item.error)

    return (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void item.refetch()}
      />
    )
  }

  const current = item.data

  return (
    <div className="space-y-6">
      <div>
        <Link
          className="text-sm text-muted-foreground underline underline-offset-4"
          to={`${basePath}/inventory`}
        >
          ← Back to inventory
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{current.local_name}</h1>
        <p className="text-sm text-muted-foreground">
          Update item details, adjust stock, review catalog suggestions, and check the customer
          view.
        </p>
      </div>

      {notice ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{notice}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNotice(null)}>
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <section
            aria-labelledby="stock-on-hand-heading"
            className="space-y-3 rounded-xl border bg-card p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="stock-on-hand-heading" className="text-sm font-semibold">
                  Stock on hand
                </h2>
                <p className="mt-1 text-2xl font-semibold">
                  {current.quantity}{' '}
                  <span className="text-sm font-normal text-muted-foreground">{current.unit}</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {isLowStock(current) ? <LowStockBadge /> : null}
                  <FreshnessLabel
                    freshness={current.freshness}
                    lastConfirmedAt={current.last_stock_confirmed_at}
                  />
                  {isNeverConfirmed(current.last_stock_confirmed_at) ? (
                    <span className="text-xs text-muted-foreground">Never confirmed</span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ConfirmStockButton
                  organizationId={organizationId}
                  branchId={branchId}
                  itemId={current.id}
                  itemName={current.local_name}
                  onConfirmed={() => {
                    setNotice(
                      `Confirmed ${current.local_name}. Freshness reset; customer view reflects it after the short search cache expires.`,
                    )
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setAdjustOpen(true)}
                >
                  Adjust stock
                </Button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Stock changes are recorded in the movement ledger and reset freshness when saved. The
              quantity updates only after the server accepts the change.
            </p>
          </section>

          <InventoryItemForm
            mode="edit"
            initial={current}
            isPending={updateItem.isPending}
            onSubmit={async (payload) => {
              await updateItem.mutateAsync(payload)
            }}
          />

          <CatalogMatchPanel organizationId={organizationId} branchId={branchId} item={current} />
        </div>

        <PreviewAsCustomer item={current} />
      </div>

      <MovementHistory
        organizationId={organizationId}
        branchId={branchId}
        itemId={current.id}
        unit={current.unit}
      />

      <StockAdjustmentDialog
        organizationId={organizationId}
        branchId={branchId}
        item={current}
        open={adjustOpen}
        onOpenChange={setAdjustOpen}
        onAdjusted={(result) => {
          setAdjustOpen(false)
          setNotice(
            `Stock for ${result.item.local_name} updated to ${result.item.quantity} ${result.item.unit}. Freshness reset.`,
          )
        }}
      />
    </div>
  )
}
