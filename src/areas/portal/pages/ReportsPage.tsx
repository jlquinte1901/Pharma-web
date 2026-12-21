import { useEffect, useId, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { Download, RefreshCw } from 'lucide-react'
import { fetchImportsPage } from '@/areas/portal/api/importQueries'
import {
  useLowStockReport,
  useReportMovements,
  useReportSummary,
  useStaffActivity,
  useStaleItemsReport,
} from '@/areas/portal/api/reportQueries'
import { useBranches } from '@/areas/portal/api/useBranches'
import { LowStockBadge } from '@/areas/portal/components/LowStockBadge'
import { Pagination } from '@/areas/portal/components/Pagination'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import {
  formatStockChange,
  formatStockSummary,
  isLowStock,
  movementTypeLabel,
} from '@/areas/portal/model/inventory/stock'
import { lastConfirmedDescription } from '@/areas/portal/model/dashboard/staleness'
import {
  buildLowStockCsv,
  buildMovementsCsv,
  buildStaffActivityCsv,
  buildStaleItemsCsv,
} from '@/areas/portal/model/reports/export'
import {
  formatAuditValue,
  reportActionLabel,
  type AuditLogEntry,
  type ReportItem,
  type ReportMovement,
} from '@/areas/portal/model/reports/types'
import { toApiError } from '@/shared/api/errors'
import { downloadCsv } from '@/shared/lib/csv'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { queryKeys } from '@/shared/api/queryKeys'
import { workspacePath } from '@/shared/lib/routes'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { FreshnessLabel } from '@/shared/ui/freshness-label'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

const LOW_STOCK_PAGE_SIZE = 5
const STALE_PAGE_SIZE = 5
const MOVEMENT_PAGE_SIZE = 10
const ACTIVITY_PAGE_SIZE = 10
const IMPORT_PAGE_SIZE = 100

function formatWhen(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function SectionError({
  title,
  error,
  onRetry,
}: {
  title: string
  error: unknown
  onRetry: () => void
}) {
  const apiError = toApiError(error)

  return (
    <ErrorState
      title={title}
      message={apiError.message}
      requestId={apiError.requestId}
      onRetry={onRetry}
    />
  )
}

export function ReportsPage() {
  const { organizationId = '' } = useParams()
  const fieldId = useId()
  const me = useMe()
  const branches = useBranches(organizationId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const isOwner = membership?.role === 'owner'

  const [branchFilter, setBranchFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [lowStockPage, setLowStockPage] = useState(1)
  const [stalePage, setStalePage] = useState(1)
  const [movementPage, setMovementPage] = useState(1)
  const [activityPage, setActivityPage] = useState(1)

  useEffect(() => {
    setLowStockPage(1)
    setStalePage(1)
    setMovementPage(1)
    setActivityPage(1)
  }, [branchFilter, fromDate, toDate])

  const branchId = branchFilter || undefined
  const from = fromDate || undefined
  const to = toDate || undefined

  const summary = useReportSummary(organizationId, { branch_id: branchId }, isOwner)
  const lowStock = useLowStockReport(
    organizationId,
    { branch_id: branchId, page: lowStockPage, per_page: LOW_STOCK_PAGE_SIZE },
    isOwner,
  )
  const staleItems = useStaleItemsReport(
    organizationId,
    { branch_id: branchId, page: stalePage, per_page: STALE_PAGE_SIZE },
    isOwner,
  )
  const movements = useReportMovements(
    organizationId,
    { branch_id: branchId, from, to, page: movementPage, per_page: MOVEMENT_PAGE_SIZE },
    isOwner,
  )
  const activity = useStaffActivity(
    organizationId,
    { from, to, page: activityPage, per_page: ACTIVITY_PAGE_SIZE },
    isOwner,
  )

  const branchList = useMemo(() => branches.data ?? [], [branches.data])
  const importQueries = useQueries({
    queries: isOwner
      ? branchList.map((branch) => ({
          queryKey: queryKeys.importList(organizationId, branch.id, {
            page: 1,
            per_page: IMPORT_PAGE_SIZE,
          }),
          queryFn: () =>
            fetchImportsPage(organizationId, branch.id, {
              page: 1,
              per_page: IMPORT_PAGE_SIZE,
            }),
          staleTime: 30_000,
        }))
      : [],
  })

  const importSummaries = useMemo(
    () =>
      branchList
        .map((branch, index) => {
          const data = importQueries[index]?.data?.data ?? []
          return {
            branchId: branch.id,
            branchName: branch.name,
            total: importQueries[index]?.data?.meta.total ?? data.length,
            completed: data.filter((record) => record.status === 'completed').length,
            inProgress: data.filter((record) =>
              [
                'uploaded',
                'parsing',
                'parsed',
                'mapped',
                'previewing',
                'previewed',
                'approved',
                'loading',
              ].includes(record.status),
            ).length,
            failed: data.filter((record) => record.status === 'failed').length,
            latest: data[0] ?? null,
          }
        })
        .filter((row) => (branchFilter ? row.branchId === branchFilter : true)),
    [branchList, importQueries, branchFilter],
  )

  if (!me.data) {
    return null
  }

  if (!isOwner) {
    return <PortalForbidden description="Reports are available to pharmacy owners only." />
  }

  function refreshReports() {
    void summary.refetch()
    void lowStock.refetch()
    void staleItems.refetch()
    void movements.refetch()
    void activity.refetch()
    importQueries.forEach((query) => void query.refetch())
  }

  function exportLowStock() {
    downloadCsv('low-stock-report.csv', buildLowStockCsv(lowStock.data?.data ?? []))
  }

  function exportStale() {
    downloadCsv('stale-items-report.csv', buildStaleItemsCsv(staleItems.data?.data ?? []))
  }

  function exportMovements() {
    downloadCsv('stock-movements-report.csv', buildMovementsCsv(movements.data?.data ?? []))
  }

  function exportActivity() {
    downloadCsv('staff-activity-report.csv', buildStaffActivityCsv(activity.data?.data ?? []))
  }

  const summaryCards: Array<{ label: string; value: number; tone?: string }> = summary.data
    ? [
        { label: 'Items', value: summary.data.items },
        { label: 'Published', value: summary.data.published_items, tone: 'text-status-in-stock' },
        { label: 'Low stock', value: summary.data.low_stock_items, tone: 'text-status-low' },
        { label: 'Out of stock', value: summary.data.out_of_stock_items, tone: 'text-status-out' },
        { label: 'Stale', value: summary.data.stale_items, tone: 'text-muted-foreground' },
        { label: 'Branches', value: summary.data.branches },
        { label: 'Members', value: summary.data.members },
        { label: 'Pending invites', value: summary.data.pending_invitations },
        { label: 'Movements today', value: summary.data.movements_today },
      ]
    : []

  const lowStockColumns: Array<DataTableColumn<ReportItem>> = [
    {
      key: 'item',
      header: 'Item',
      cell: (item) => (
        <div>
          <Link
            className="font-medium underline-offset-4 hover:underline"
            to={`${workspacePath(organizationId, item.branch.id)}/inventory/${item.id}`}
          >
            {item.local_name}
          </Link>
          <p className="text-xs text-muted-foreground">{item.branch.name}</p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      cell: (item) => (
        <div className="space-y-1">
          <p>{formatStockSummary(item)}</p>
          {isLowStock(item) ? <LowStockBadge /> : null}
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
  ]

  const staleColumns: Array<DataTableColumn<ReportItem>> = [
    {
      key: 'item',
      header: 'Item',
      cell: (item) => (
        <div>
          <Link
            className="font-medium underline-offset-4 hover:underline"
            to={`${workspacePath(organizationId, item.branch.id)}/inventory/${item.id}`}
          >
            {item.local_name}
          </Link>
          <p className="text-xs text-muted-foreground">{item.branch.name}</p>
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      cell: (item) => formatStockSummary(item),
    },
    {
      key: 'freshness',
      header: 'Freshness',
      cell: (item) => (
        <div className="space-y-1">
          <FreshnessLabel
            freshness={item.freshness}
            lastConfirmedAt={item.last_stock_confirmed_at}
          />
          <p className="text-xs text-muted-foreground">
            {lastConfirmedDescription(item.last_stock_confirmed_at)}
          </p>
        </div>
      ),
    },
  ]

  const movementColumns: Array<DataTableColumn<ReportMovement>> = [
    {
      key: 'when',
      header: 'When',
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{formatWhen(row.created_at)}</span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (row) => (
        <span className="text-xs font-medium">
          {row.type === 'import' ? 'Import' : movementTypeLabel(row.type)}
        </span>
      ),
    },
    {
      key: 'item',
      header: 'Item',
      cell: (row) => (
        <div>
          <p className="text-sm">{row.item.local_name}</p>
          <p className="text-xs text-muted-foreground">{row.branch.name}</p>
        </div>
      ),
    },
    {
      key: 'change',
      header: 'Change',
      cell: (row) => (
        <span
          className={cn(
            'font-medium whitespace-nowrap',
            row.quantity_delta > 0
              ? 'text-status-in-stock'
              : row.quantity_delta < 0
                ? 'text-status-out'
                : 'text-muted-foreground',
          )}
        >
          {formatStockChange(row.quantity_delta)} → {row.quantity_after}
        </span>
      ),
    },
    {
      key: 'by',
      header: 'By',
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{row.user?.name ?? 'System / import'}</span>
      ),
    },
  ]

  const activityColumns: Array<DataTableColumn<AuditLogEntry>> = [
    {
      key: 'when',
      header: 'When',
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{formatWhen(row.created_at)}</span>
      ),
    },
    {
      key: 'actor',
      header: 'Staff',
      cell: (row) => <span className="text-xs">{row.actor?.name ?? 'System'}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      cell: (row) => (
        <span className="text-xs font-medium" title={row.action}>
          {reportActionLabel(row.action)}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      cell: (row) => (
        <span className="block max-w-xs text-xs break-all text-muted-foreground">
          {formatAuditValue(row.after)}
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {membership?.organization.name} · Owner reports
          </p>
          <h1 className="text-2xl font-semibold">Reports</h1>
          <p className="text-sm text-muted-foreground">
            Stock health, low stock, stale items, stock movements, import summaries, and staff
            activity.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={summary.isFetching}
          onClick={refreshReports}
        >
          <RefreshCw
            aria-hidden="true"
            className={summary.isFetching ? 'animate-spin' : undefined}
          />
          {summary.isFetching ? 'Refreshing…' : 'Refresh reports'}
        </Button>
      </div>

      <section
        aria-label="Report filters"
        className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3"
      >
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-branch`}>Branch</Label>
          <select
            id={`${fieldId}-branch`}
            className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
            value={branchFilter}
            onChange={(event) => setBranchFilter(event.target.value)}
          >
            <option value="">All branches</option>
            {branchList.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-from`}>From date</Label>
          <Input
            id={`${fieldId}-from`}
            type="date"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-to`}>To date</Label>
          <Input
            id={`${fieldId}-to`}
            type="date"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-3">
          The branch filter applies to totals, low stock, stale items, and movements. Date filters
          apply to stock movements and staff activity.
        </p>
      </section>

      <section aria-labelledby={`${fieldId}-totals`} className="space-y-3">
        <h2 id={`${fieldId}-totals`} className="text-lg font-semibold">
          Totals
        </h2>
        {summary.isPending ? (
          <p className="text-sm text-muted-foreground">Loading totals…</p>
        ) : summary.isError ? (
          <SectionError
            title="We could not load report totals"
            error={summary.error}
            onRetry={() => void summary.refetch()}
          />
        ) : summary.data ? (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {summaryCards.map((card) => (
                <div key={card.label} className="rounded-xl border bg-card p-3">
                  <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
                    {card.label}
                  </dt>
                  <dd className={cn('mt-1 text-2xl font-semibold', card.tone)}>{card.value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-xs text-muted-foreground">
              Generated {formatWhen(summary.data.generated_at)}
            </p>
          </>
        ) : null}
      </section>

      <section aria-labelledby={`${fieldId}-low-stock`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id={`${fieldId}-low-stock`} className="text-lg font-semibold">
              Low stock
            </h2>
            <p className="text-xs text-muted-foreground">
              Items at or below their low-stock threshold (or marked low manually).
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(lowStock.data?.data.length ?? 0) === 0}
            onClick={exportLowStock}
          >
            <Download aria-hidden="true" />
            Export low stock CSV
          </Button>
        </div>
        {lowStock.isError && !lowStock.data ? (
          <SectionError
            title="We could not load low-stock items"
            error={lowStock.error}
            onRetry={() => void lowStock.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={lowStockColumns}
              rows={lowStock.data?.data ?? []}
              getRowKey={(item) => item.id}
              isLoading={lowStock.isPending}
              empty={
                <EmptyState
                  title="No low-stock items"
                  description="Nothing is at or below its low-stock threshold for this filter."
                />
              }
            />
            {lowStock.data ? (
              <Pagination
                page={lowStock.data.meta.current_page}
                lastPage={lowStock.data.meta.last_page}
                total={lowStock.data.meta.total}
                label="low-stock items"
                onPageChange={setLowStockPage}
              />
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby={`${fieldId}-stale`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id={`${fieldId}-stale`} className="text-lg font-semibold">
              Stale items
            </h2>
            <p className="text-xs text-muted-foreground">
              Items whose stock has not been confirmed within the stale window (oldest first).
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(staleItems.data?.data.length ?? 0) === 0}
            onClick={exportStale}
          >
            <Download aria-hidden="true" />
            Export stale items CSV
          </Button>
        </div>
        {staleItems.isError && !staleItems.data ? (
          <SectionError
            title="We could not load stale items"
            error={staleItems.error}
            onRetry={() => void staleItems.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={staleColumns}
              rows={staleItems.data?.data ?? []}
              getRowKey={(item) => item.id}
              isLoading={staleItems.isPending}
              empty={
                <EmptyState
                  title="No stale items"
                  description="Every item in this filter has been confirmed recently."
                />
              }
            />
            {staleItems.data ? (
              <Pagination
                page={staleItems.data.meta.current_page}
                lastPage={staleItems.data.meta.last_page}
                total={staleItems.data.meta.total}
                label="stale items"
                onPageChange={setStalePage}
              />
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby={`${fieldId}-movements`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id={`${fieldId}-movements`} className="text-lg font-semibold">
              Stock movements
            </h2>
            <p className="text-xs text-muted-foreground">
              Read-only ledger filtered by branch and date range.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(movements.data?.data.length ?? 0) === 0}
            onClick={exportMovements}
          >
            <Download aria-hidden="true" />
            Export movements CSV
          </Button>
        </div>
        {movements.isError && !movements.data ? (
          <SectionError
            title="We could not load stock movements"
            error={movements.error}
            onRetry={() => void movements.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={movementColumns}
              rows={movements.data?.data ?? []}
              getRowKey={(row) => row.id}
              isLoading={movements.isPending}
              empty={
                <EmptyState
                  title="No stock movements"
                  description="No movements match this branch and date range."
                />
              }
            />
            {movements.data ? (
              <Pagination
                page={movements.data.meta.current_page}
                lastPage={movements.data.meta.last_page}
                total={movements.data.meta.total}
                label="movements"
                onPageChange={setMovementPage}
              />
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby={`${fieldId}-imports`} className="space-y-3">
        <div>
          <h2 id={`${fieldId}-imports`} className="text-lg font-semibold">
            Import summaries
          </h2>
          <p className="text-xs text-muted-foreground">
            Import activity per branch (latest 100 imports loaded per branch).
          </p>
        </div>
        {branches.isPending || importQueries.some((query) => query.isPending) ? (
          <p className="text-sm text-muted-foreground">Loading import summaries…</p>
        ) : importSummaries.length === 0 ? (
          <EmptyState
            title="No import activity"
            description="No imports have been uploaded for this branch yet."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-muted/50 text-xs tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Branch
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Imports
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Completed
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    In progress
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Failed
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Latest
                  </th>
                </tr>
              </thead>
              <tbody>
                {importSummaries.map((row) => (
                  <tr key={row.branchId} className="border-t">
                    <td className="px-4 py-3 font-medium">{row.branchName}</td>
                    <td className="px-4 py-3">{row.total}</td>
                    <td className="px-4 py-3 text-status-in-stock">{row.completed}</td>
                    <td className="px-4 py-3">{row.inProgress}</td>
                    <td className="px-4 py-3 text-status-out">{row.failed}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {row.latest ? `${row.latest.original_filename} · ${row.latest.status}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby={`${fieldId}-activity`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id={`${fieldId}-activity`} className="text-lg font-semibold">
              Staff activity
            </h2>
            <p className="text-xs text-muted-foreground">
              Staff actions from the audit log (date range applies; branch filter does not).
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(activity.data?.data.length ?? 0) === 0}
            onClick={exportActivity}
          >
            <Download aria-hidden="true" />
            Export staff activity CSV
          </Button>
        </div>
        {activity.isError && !activity.data ? (
          <SectionError
            title="We could not load staff activity"
            error={activity.error}
            onRetry={() => void activity.refetch()}
          />
        ) : (
          <>
            <DataTable
              columns={activityColumns}
              rows={activity.data?.data ?? []}
              getRowKey={(row) => row.id}
              isLoading={activity.isPending}
              empty={
                <EmptyState
                  title="No staff activity"
                  description="No staff actions match this date range."
                />
              }
            />
            {activity.data ? (
              <Pagination
                page={activity.data.meta.current_page}
                lastPage={activity.data.meta.last_page}
                total={activity.data.meta.total}
                label="staff actions"
                onPageChange={setActivityPage}
              />
            ) : null}
          </>
        )}
      </section>

      {summary.isError && summary.data ? (
        <Alert>
          <AlertDescription>
            Could not refresh totals: {toApiError(summary.error).message}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
