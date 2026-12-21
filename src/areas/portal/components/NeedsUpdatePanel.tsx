import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useNeedsUpdate, type NeedsUpdateRow } from '@/areas/portal/api/useNeedsUpdate'
import { ConfirmStockButton } from '@/areas/portal/components/ConfirmStockButton'
import { LowStockBadge } from '@/areas/portal/components/LowStockBadge'
import { StockAdjustmentDialog } from '@/areas/portal/components/StockAdjustmentDialog'
import type { Branch } from '@/areas/portal/model/branch/types'
import {
  formatStockSummary,
  isLowStock,
  type StockAdjustmentResult,
} from '@/areas/portal/model/inventory/stock'
import { isNeverConfirmed } from '@/areas/portal/model/dashboard/staleness'
import { workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { FreshnessLabel } from '@/shared/ui/freshness-label'

const PAGE_SIZE = 10

type NeedsUpdatePanelProps = {
  organizationId: string
  branches: Branch[]
}

function PanelSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Checking which items need a stock update…</span>
      {[0, 1, 2].map((index) => (
        <div key={index} aria-hidden="true" className="space-y-3 rounded-xl border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="h-4 w-44 animate-pulse rounded bg-muted" />
              <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            </div>
            <div className="h-7 w-36 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="flex gap-2">
            <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
            <div className="h-5 w-28 animate-pulse rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function StaleItemCard({
  organizationId,
  row,
  onConfirm,
  onAdjust,
}: {
  organizationId: string
  row: NeedsUpdateRow
  onConfirm: (result: StockAdjustmentResult) => void
  onAdjust: () => void
}) {
  const { item, branch } = row
  const itemHref = `${workspacePath(organizationId, branch.id)}/inventory/${item.id}`

  return (
    <li className="rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <Link to={itemHref} className="text-sm font-semibold hover:underline">
            {item.local_name}
          </Link>
          <p className="text-xs text-muted-foreground">
            {branch.name}
            {item.medicine?.label ? ` · ${item.medicine.label}` : ' · No catalog match'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
              {formatStockSummary(item)}
            </span>
            {isLowStock(item) ? <LowStockBadge /> : null}
            <FreshnessLabel
              freshness={item.freshness}
              lastConfirmedAt={item.last_stock_confirmed_at}
            />
            {isNeverConfirmed(item.last_stock_confirmed_at) ? (
              <span className="text-xs text-muted-foreground">Never confirmed</span>
            ) : null}
            {!item.is_published ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                Draft
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <ConfirmStockButton
            organizationId={organizationId}
            branchId={branch.id}
            itemId={item.id}
            itemName={item.local_name}
            onConfirmed={onConfirm}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`Adjust stock: ${item.local_name}`}
            onClick={onAdjust}
          >
            Adjust stock
          </Button>
        </div>
      </div>
    </li>
  )
}

export function NeedsUpdatePanel({ organizationId, branches }: NeedsUpdatePanelProps) {
  const needsUpdate = useNeedsUpdate(organizationId, branches)
  const [branchFilter, setBranchFilter] = useState<'all' | string>('all')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [adjustTarget, setAdjustTarget] = useState<NeedsUpdateRow | null>(null)

  const branchKey = branches.map((branch) => branch.id).join(',')

  useEffect(() => {
    setPage(1)
  }, [branchFilter, branchKey])

  const rows = useMemo(
    () =>
      branchFilter === 'all'
        ? needsUpdate.rows
        : needsUpdate.rows.filter((row) => row.branch.id === branchFilter),
    [needsUpdate.rows, branchFilter],
  )

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const pagedRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const neverConfirmedCount = rows.filter((row) => !row.item.last_stock_confirmed_at).length
  const overdueCount = rows.length - neverConfirmedCount

  function handleConfirmed(row: NeedsUpdateRow, result: StockAdjustmentResult) {
    setNotice(
      `Confirmed ${row.item.local_name} at ${row.branch.name}. Freshness now: ${
        result.item.last_stock_confirmed_at ? 'just confirmed' : 'pending refresh'
      }.`,
    )
  }

  function handleAdjusted(row: NeedsUpdateRow, result: StockAdjustmentResult) {
    setNotice(
      `Stock for ${row.item.local_name} at ${row.branch.name} is now ${result.item.quantity} ${result.item.unit}. Freshness reset.`,
    )
    setAdjustTarget(null)
  }

  return (
    <div className="space-y-3">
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {needsUpdate.isPending || (needsUpdate.isError && rows.length === 0)
            ? 'Checking stock freshness…'
            : rows.length === 0
              ? 'No stale items.'
              : `${rows.length} ${rows.length === 1 ? 'item needs' : 'items need'} an update · ${neverConfirmedCount} never confirmed · ${overdueCount} overdue`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 ? (
            <select
              aria-label="Filter needs update by branch"
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={branchFilter}
              onChange={(event) => setBranchFilter(event.target.value)}
            >
              <option value="all">All branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={needsUpdate.isFetching}
            onClick={() => void needsUpdate.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={needsUpdate.isFetching ? 'animate-spin' : undefined}
            />
            {needsUpdate.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
      </div>

      {needsUpdate.truncated ? (
        <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          Showing up to 100 items per branch and freshness bucket. Open a branch inventory to see
          every item.
        </p>
      ) : null}

      {needsUpdate.isError && rows.length > 0 ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Some branches could not be loaded
              {needsUpdate.error ? `: ${needsUpdate.error.message}` : '.'}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void needsUpdate.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {needsUpdate.isPending ? (
        <PanelSkeleton />
      ) : needsUpdate.isError && rows.length === 0 ? (
        <ErrorState
          title="We could not load items that need an update"
          message={needsUpdate.error?.message ?? 'Unable to load stale inventory items.'}
          requestId={needsUpdate.error?.requestId}
          onRetry={() => void needsUpdate.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Everything is up to date"
          description="No items in these branches need a stock confirmation right now. Fresh items stay out of this list."
          action={
            branches.length > 0 ? (
              <Link
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                to={`${workspacePath(organizationId, branches[0].id)}/inventory`}
              >
                Open inventory
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="space-y-3" aria-label="Items that need a stock update">
            {pagedRows.map((row) => (
              <StaleItemCard
                key={`${row.branch.id}-${row.item.id}`}
                organizationId={organizationId}
                row={row}
                onConfirm={(result) => handleConfirmed(row, result)}
                onAdjust={() => setAdjustTarget(row)}
              />
            ))}
          </ul>

          {totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-xs text-muted-foreground">
                Page {page} of {totalPages} · {rows.length} items
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <StockAdjustmentDialog
        organizationId={organizationId}
        branchId={adjustTarget?.branch.id ?? ''}
        item={adjustTarget?.item ?? null}
        open={adjustTarget !== null}
        onOpenChange={(next) => {
          if (!next) {
            setAdjustTarget(null)
          }
        }}
        onAdjusted={(result) => {
          if (adjustTarget) {
            handleAdjusted(adjustTarget, result)
          }
        }}
      />
    </div>
  )
}
