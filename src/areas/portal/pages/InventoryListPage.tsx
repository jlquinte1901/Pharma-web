import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useInventoryList } from '@/areas/portal/api/inventoryQueries'
import { useBulkPublish } from '@/areas/portal/api/inventoryMutations'
import { ConfirmStockButton } from '@/areas/portal/components/ConfirmStockButton'
import { LowStockBadge } from '@/areas/portal/components/LowStockBadge'
import { StockAdjustmentDialog } from '@/areas/portal/components/StockAdjustmentDialog'
import { isPublishable } from '@/areas/portal/model/inventory/matching'
import { isLowStock } from '@/areas/portal/model/inventory/stock'
import type { InventoryItem, InventoryListQuery } from '@/areas/portal/model/inventory/types'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { organizationPath, workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { FreshnessLabel } from '@/shared/ui/freshness-label'
import { Input } from '@/shared/ui/input'

const SORT_OPTIONS: Array<{ value: NonNullable<InventoryListQuery['sort']>; label: string }> = [
  { value: 'local_name', label: 'Name A–Z' },
  { value: '-local_name', label: 'Name Z–A' },
  { value: 'quantity', label: 'Quantity low → high' },
  { value: '-quantity', label: 'Quantity high → low' },
  { value: 'last_stock_confirmed_at', label: 'Oldest confirmation' },
  { value: '-last_stock_confirmed_at', label: 'Newest confirmation' },
]

export function InventoryListPage() {
  const { organizationId = '', branchId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(searchParams.get('search') ?? '')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null)
  const me = useMe()
  const bulk = useBulkPublish(organizationId, branchId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const canPublish =
    membership?.role === 'owner' || Boolean(membership?.permissions.includes('inventory.publish'))

  const query = useMemo<InventoryListQuery>(() => {
    const matchStatus = searchParams.get('match_status')
    const freshness = searchParams.get('freshness')
    const published = searchParams.get('published')
    const lowStock = searchParams.get('low_stock')
    const sort = searchParams.get('sort')
    const page = Number(searchParams.get('page') ?? '1')
    const perPage = Number(searchParams.get('per_page') ?? '10')

    return {
      search: searchParams.get('search') ?? undefined,
      match_status:
        matchStatus === 'unmatched' || matchStatus === 'suggested' || matchStatus === 'confirmed'
          ? matchStatus
          : undefined,
      published: published === 'true' ? true : published === 'false' ? false : undefined,
      low_stock: lowStock === 'true' ? true : undefined,
      freshness:
        freshness === 'fresh' || freshness === 'overdue' || freshness === 'unknown'
          ? freshness
          : undefined,
      sort: SORT_OPTIONS.some((option) => option.value === sort)
        ? (sort as NonNullable<InventoryListQuery['sort']>)
        : undefined,
      page: Number.isFinite(page) && page > 0 ? page : 1,
      per_page: Number.isFinite(perPage) && perPage > 0 ? Math.min(perPage, 100) : 10,
    }
  }, [searchParams])

  const items = useInventoryList(organizationId, branchId, query)
  const basePath = workspacePath(organizationId, branchId)

  useEffect(() => {
    setSearchInput(searchParams.get('search') ?? '')
  }, [searchParams])

  useEffect(() => {
    setSelected(new Set())
    setActionError(null)
    setNotice(null)
  }, [searchParams])

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams)

    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') {
        next.delete(key)
      } else {
        next.set(key, value)
      }
    }

    if (!('page' in patch)) {
      next.delete('page')
    }

    setSearchParams(next, { replace: true })
  }

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    updateParams({ search: searchInput.trim() || null })
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)

      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }

      return next
    })
  }

  async function runPublish(itemIds: string[], published: boolean) {
    setActionError(null)
    setNotice(null)

    const rows = items.data?.data ?? []
    const targets = rows.filter((item) => itemIds.includes(item.id))
    const blocked = published ? targets.filter((item) => !isPublishable(item)) : []

    if (blocked.length > 0) {
      setActionError(
        `Cannot publish unmatched items (${blocked.map((item) => item.local_name).join(', ')}). Match each item to the catalog first.`,
      )
      return
    }

    try {
      await bulk.mutateAsync({ itemIds, published })
      setSelected(new Set())
      setNotice(
        published
          ? `${itemIds.length} item${itemIds.length === 1 ? '' : 's'} published.`
          : `${itemIds.length} item${itemIds.length === 1 ? '' : 's'} unpublished.`,
      )
    } catch (caught) {
      setActionError(apiErrorMessage(caught))
    }
  }

  const selectedIds = Array.from(selected)
  const selectedItems = (items.data?.data ?? []).filter((item) => selected.has(item.id))
  const selectedHasUnmatched = selectedItems.some((item) => !isPublishable(item))

  const columns: Array<DataTableColumn<InventoryItem>> = [
    ...(canPublish
      ? [
          {
            key: 'select',
            header: '',
            cell: (item: InventoryItem) => (
              <input
                type="checkbox"
                aria-label={`Select ${item.local_name}`}
                checked={selected.has(item.id)}
                onChange={(event) => toggleSelected(item.id, event.target.checked)}
              />
            ),
            className: 'w-10',
          },
        ]
      : []),
    {
      key: 'item',
      header: 'Item',
      cell: (item) => (
        <div>
          <p className="font-medium">{item.local_name}</p>
          <p className="text-xs text-muted-foreground">
            {item.medicine?.label ?? 'No catalog match'}
            {item.product ? ` · ${item.product.brand_name}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'match',
      header: 'Catalog',
      cell: (item) => (
        <div className="space-y-1">
          <span
            className={
              item.match_status === 'confirmed'
                ? 'rounded-full bg-status-in-stock/10 px-2 py-0.5 text-xs font-medium text-status-in-stock'
                : 'rounded-full bg-status-low/10 px-2 py-0.5 text-xs font-medium text-status-low'
            }
          >
            {item.match_status}
          </span>
          {!isPublishable(item) ? (
            <p className="text-xs text-muted-foreground">Match first before publishing</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      cell: (item) => (
        <div>
          <p className="text-sm">
            {item.availability_mode === 'status_only'
              ? (item.availability ?? 'status only').replace('_', ' ')
              : `${item.quantity} ${item.unit}`}
          </p>
          <p className="text-xs text-muted-foreground capitalize">
            {(item.availability ?? 'not listed').replace('_', ' ')}
          </p>
          {isLowStock(item) ? (
            <div className="mt-1">
              <LowStockBadge />
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'freshness',
      header: 'Freshness',
      cell: (item) => (
        <FreshnessLabel freshness={item.freshness} lastConfirmedAt={item.last_stock_confirmed_at} />
      ),
    },
    {
      key: 'published',
      header: 'Published',
      cell: (item) => (
        <span
          className={
            item.is_published
              ? 'rounded-full bg-status-in-stock/10 px-2 py-0.5 text-xs font-medium text-status-in-stock'
              : 'rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground'
          }
        >
          {item.is_published ? 'Published' : 'Draft'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (item) => (
        <div className="flex flex-wrap gap-2">
          <Link
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
            to={`${basePath}/inventory/${item.id}`}
          >
            Edit / Match
          </Link>
          <ConfirmStockButton
            organizationId={organizationId}
            branchId={branchId}
            itemId={item.id}
            itemName={item.local_name}
            onConfirmed={() => {
              setActionError(null)
              setNotice(`Confirmed ${item.local_name}. Freshness reset.`)
            }}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`Adjust stock: ${item.local_name}`}
            onClick={() => setAdjustItem(item)}
          >
            Adjust stock
          </Button>
          {canPublish ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={bulk.isPending || (!item.is_published && !isPublishable(item))}
              title={
                !item.is_published && !isPublishable(item)
                  ? 'Match this item to a catalog medicine before publishing.'
                  : undefined
              }
              onClick={() => void runPublish([item.id], !item.is_published)}
            >
              {item.is_published ? 'Unpublish' : 'Publish'}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            <Link
              className="underline underline-offset-4"
              to={`${organizationPath(organizationId)}/branches`}
            >
              {membership?.organization.name ?? 'Organization'}
            </Link>
          </p>
          <h1 className="text-2xl font-semibold">Inventory</h1>
        </div>
        <Link className={buttonVariants()} to={`${basePath}/inventory/new`}>
          <Plus aria-hidden="true" />
          Add item
        </Link>
      </div>

      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-3 rounded-xl border bg-card p-4">
        <form className="flex flex-wrap gap-2" onSubmit={onSearchSubmit}>
          <Input
            aria-label="Search inventory"
            className="max-w-xs"
            placeholder="Search item, SKU, medicine, brand"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" variant="outline">
            Search
          </Button>
          <select
            aria-label="Match status filter"
            className="h-8 rounded-lg border bg-background px-2.5 text-sm"
            value={query.match_status ?? ''}
            onChange={(event) => updateParams({ match_status: event.target.value || null })}
          >
            <option value="">All match states</option>
            <option value="confirmed">Confirmed</option>
            <option value="suggested">Suggested</option>
            <option value="unmatched">Unmatched</option>
          </select>
          <select
            aria-label="Published filter"
            className="h-8 rounded-lg border bg-background px-2.5 text-sm"
            value={query.published === undefined ? '' : String(query.published)}
            onChange={(event) => updateParams({ published: event.target.value || null })}
          >
            <option value="">All visibility</option>
            <option value="true">Published</option>
            <option value="false">Draft</option>
          </select>
          <select
            aria-label="Freshness filter"
            className="h-8 rounded-lg border bg-background px-2.5 text-sm"
            value={query.freshness ?? ''}
            onChange={(event) => updateParams({ freshness: event.target.value || null })}
          >
            <option value="">All freshness</option>
            <option value="fresh">Fresh</option>
            <option value="overdue">Overdue</option>
            <option value="unknown">Unknown</option>
          </select>
          <label className="flex h-8 items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={Boolean(query.low_stock)}
              onChange={(event) =>
                updateParams({ low_stock: event.target.checked ? 'true' : null })
              }
            />
            Low stock only
          </label>
          <select
            aria-label="Sort inventory"
            className="h-8 rounded-lg border bg-background px-2.5 text-sm"
            value={query.sort ?? 'local_name'}
            onChange={(event) => updateParams({ sort: event.target.value })}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </form>

        {canPublish ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">{selectedIds.length} selected</span>
            <Button
              type="button"
              size="sm"
              disabled={selectedIds.length === 0 || bulk.isPending || selectedHasUnmatched}
              title={
                selectedHasUnmatched
                  ? 'Some selected items are unmatched. Match them first before publishing.'
                  : undefined
              }
              onClick={() => void runPublish(selectedIds, true)}
            >
              Publish selected
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={selectedIds.length === 0 || bulk.isPending}
              onClick={() => void runPublish(selectedIds, false)}
            >
              Unpublish selected
            </Button>
            {selectedHasUnmatched ? (
              <span className="text-xs text-status-low">
                Some selected items are unmatched and cannot be published.
              </span>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Publishing requires the inventory.publish permission.
          </p>
        )}
      </div>

      {items.isPending ? (
        <DataTable columns={columns} rows={[]} getRowKey={(item) => item.id} isLoading />
      ) : items.isError ? (
        (() => {
          const error = toApiError(items.error)

          return (
            <ErrorState
              message={error.message}
              requestId={error.requestId}
              onRetry={() => void items.refetch()}
            />
          )
        })()
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={items.data.data}
            getRowKey={(item) => item.id}
            empty={
              <EmptyState
                title="No inventory items found"
                description="Try clearing filters or add the first item for this branch."
                action={
                  <Button type="button" variant="outline" onClick={() => setSearchParams({})}>
                    Clear filters
                  </Button>
                }
              />
            }
          />

          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">
              Page {items.data.meta.current_page} of {items.data.meta.last_page} ·{' '}
              {items.data.meta.total} items
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={items.data.meta.current_page <= 1}
                onClick={() => updateParams({ page: String(items.data.meta.current_page - 1) })}
              >
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={items.data.meta.current_page >= items.data.meta.last_page}
                onClick={() => updateParams({ page: String(items.data.meta.current_page + 1) })}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <StockAdjustmentDialog
        organizationId={organizationId}
        branchId={branchId}
        item={adjustItem}
        open={adjustItem !== null}
        onOpenChange={(next) => {
          if (!next) {
            setAdjustItem(null)
          }
        }}
        onAdjusted={(result) => {
          setActionError(null)
          setNotice(
            `Stock for ${result.item.local_name} updated to ${result.item.quantity} ${result.item.unit}. Freshness reset.`,
          )
          setAdjustItem(null)
        }}
      />
    </div>
  )
}
