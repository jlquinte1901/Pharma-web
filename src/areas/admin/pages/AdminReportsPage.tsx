import { RefreshCw } from 'lucide-react'
import { useAdminDataQuality, useAdminSummary } from '@/areas/admin/api/adminApi'
import { formatAdminDate } from '@/areas/admin/model/types'
import { toApiError } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

type DuplicateGroup = {
  branch_id: string
  normalized_name: string
  unit: string
  item_count: number
}

export function AdminReportsPage() {
  const summary = useAdminSummary()
  const quality = useAdminDataQuality()

  function refresh() {
    void summary.refetch()
    void quality.refetch()
  }

  if (quality.isPending || summary.isPending) {
    return <p className="text-sm text-muted-foreground">Loading platform reports…</p>
  }

  if (quality.isError && !quality.data) {
    const error = toApiError(quality.error)
    return (
      <ErrorState
        title="We could not load data quality reports"
        message={error.message}
        requestId={error.requestId}
        onRetry={refresh}
      />
    )
  }

  const qualityData = quality.data
  const summaryData = summary.data
  if (!qualityData) {
    return null
  }

  const duplicateColumns: Array<DataTableColumn<DuplicateGroup>> = [
    { key: 'name', header: 'Normalized name', cell: (row) => row.normalized_name },
    { key: 'unit', header: 'Unit', cell: (row) => row.unit },
    { key: 'count', header: 'Duplicates', cell: (row) => row.item_count },
    {
      key: 'branch',
      header: 'Branch ID',
      cell: (row) => <span className="font-mono text-[11px]">{row.branch_id}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Platform reports</h1>
          <p className="text-sm text-muted-foreground">
            Import monitoring, discovery usage, and data-quality signals. Generated{' '}
            {formatAdminDate(qualityData.generated_at)}
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <section aria-labelledby="report-ops-heading" className="space-y-3">
        <h2 id="report-ops-heading" className="text-lg font-semibold">
          Operations
        </h2>
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Imports completed', value: summaryData?.imports.completed ?? '—' },
            { label: 'Imports failed', value: summaryData?.imports.failed ?? '—' },
            { label: 'Searches today', value: summaryData?.discovery.searches_today ?? '—' },
            {
              label: 'Searches last 7 days',
              value: summaryData?.discovery.searches_last_7_days ?? '—',
            },
            {
              label: 'Unmatched inventory items',
              value: summaryData?.inventory.unmatched_items ?? '—',
            },
            { label: 'Unverified branches', value: qualityData.unverified_branches },
            { label: 'Pending organizations', value: qualityData.pending_organizations },
            { label: 'Pending suggestions', value: qualityData.pending_catalog_suggestions },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border bg-card p-3">
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
                {card.label}
              </dt>
              <dd className="mt-1 text-2xl font-semibold">{card.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted-foreground">
          Availability-report triage needs an admin endpoint that is not part of the current API;
          reports submitted by customers are recorded server-side but cannot be listed here yet.
        </p>
      </section>

      <section aria-labelledby="duplicates-heading" className="space-y-3">
        <div>
          <h2 id="duplicates-heading" className="text-lg font-semibold">
            Duplicate inventory groups
          </h2>
          <p className="text-xs text-muted-foreground">
            Same branch, item name (case-insensitive), and unit appearing more than once.
          </p>
        </div>
        <DataTable
          columns={duplicateColumns}
          rows={qualityData.duplicates}
          getRowKey={(row) => `${row.branch_id}-${row.normalized_name}-${row.unit}`}
          empty={
            <EmptyState
              title="No duplicate inventory groups"
              description="No branch currently has duplicate item names for the same unit."
            />
          }
        />
      </section>
    </div>
  )
}
