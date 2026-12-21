import { useId, useState } from 'react'
import { useInventoryMovements } from '@/areas/portal/api/inventoryQueries'
import {
  MOVEMENT_TYPES,
  formatMovementDate,
  formatStockChange,
  movementTypeLabel,
  type MovementType,
  type StockMovement,
} from '@/areas/portal/model/inventory/stock'
import { toApiError } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

type MovementFilter = 'all' | MovementType

const MOVEMENT_BADGE_CLASSES: Record<MovementType, string> = {
  receipt: 'bg-status-in-stock/10 text-status-in-stock',
  sale_adjustment: 'bg-status-low/10 text-status-low',
  damage: 'bg-status-out/10 text-status-out',
  correction: 'bg-muted text-foreground',
  confirmation: 'bg-primary/10 text-primary',
}

function movementToneClass(type: string): string {
  return MOVEMENT_BADGE_CLASSES[type as MovementType] ?? 'bg-muted text-foreground'
}

type MovementHistoryProps = {
  organizationId: string
  branchId: string
  itemId: string
  unit?: string
}

export function MovementHistory({ organizationId, branchId, itemId, unit }: MovementHistoryProps) {
  const headingId = useId()
  const [typeFilter, setTypeFilter] = useState<MovementFilter>('all')
  const movements = useInventoryMovements(organizationId, branchId, itemId, { per_page: 100 })
  const allRows = (movements.data?.data ?? []) as StockMovement[]
  const rows =
    typeFilter === 'all' ? allRows : allRows.filter((movement) => movement.type === typeFilter)
  const total = movements.data?.meta.total ?? 0

  const columns: Array<DataTableColumn<StockMovement>> = [
    {
      key: 'when',
      header: 'When',
      cell: (movement) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatMovementDate(movement.created_at)}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (movement) => (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
            movementToneClass(movement.type),
          )}
        >
          {movementTypeLabel(movement.type)}
        </span>
      ),
    },
    {
      key: 'change',
      header: 'Change',
      cell: (movement) => (
        <span
          className={cn(
            'font-medium whitespace-nowrap',
            movement.quantity_delta > 0
              ? 'text-status-in-stock'
              : movement.quantity_delta < 0
                ? 'text-status-out'
                : 'text-muted-foreground',
          )}
        >
          {formatStockChange(movement.quantity_delta, unit)}
        </span>
      ),
    },
    {
      key: 'after',
      header: 'Stock after',
      cell: (movement) => (
        <span className="whitespace-nowrap">
          {movement.quantity_after}
          {unit ? ` ${unit}` : ''}
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason',
      cell: (movement) => (
        <span className="text-xs break-words text-muted-foreground">{movement.reason ?? '—'}</span>
      ),
    },
  ]

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-base font-semibold">
            Movement history
          </h2>
          <p className="text-xs text-muted-foreground">
            Read-only ledger of stock changes and confirmations for this item, newest first.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${headingId}-filter`} className="text-xs text-muted-foreground">
            Type
          </label>
          <select
            id={`${headingId}-filter`}
            aria-label="Filter movements by type"
            className="h-8 rounded-lg border bg-background px-2 text-xs"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as MovementFilter)}
          >
            <option value="all">All types</option>
            {MOVEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {movementTypeLabel(type)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {movements.isError && movements.data ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>Could not refresh movement history. Showing the last loaded ledger.</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void movements.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {movements.isError && !movements.data ? (
        (() => {
          const error = toApiError(movements.error)

          return (
            <ErrorState
              title="We could not load movement history"
              message={error.message}
              requestId={error.requestId}
              onRetry={() => void movements.refetch()}
            />
          )
        })()
      ) : movements.isPending ? (
        <DataTable columns={columns} rows={[]} getRowKey={(movement) => movement.id} isLoading />
      ) : total === 0 ? (
        <EmptyState
          title="No stock movements yet"
          description="Adjustments and stock confirmations for this item will appear here."
        />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={rows}
            getRowKey={(movement) => movement.id}
            empty={
              <EmptyState
                title="No matching movements"
                description="No movements match this type filter."
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setTypeFilter('all')}
                  >
                    Clear filter
                  </Button>
                }
              />
            }
          />
          <p className="text-xs text-muted-foreground">
            Showing {rows.length} of {total} movements
            {total > allRows.length ? ` (latest ${allRows.length} loaded)` : ''}.
          </p>
        </>
      )}
    </section>
  )
}
