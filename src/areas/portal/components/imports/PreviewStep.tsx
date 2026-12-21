import { useId, useState } from 'react'
import { Download } from 'lucide-react'
import { fetchAllRejectedRows, useImportRows } from '@/areas/portal/api/importQueries'
import {
  MATCH_STATUS_META,
  ROW_ACTION_META,
  SNAPSHOT_BANNER,
  buildRejectedRowsCsv,
  formatBytes,
  normalizedText,
  type MappingFieldKey,
} from '@/areas/portal/model/imports/helpers'
import type {
  ImportMatchStatus,
  ImportRecord,
  ImportRow,
  ImportRowAction,
} from '@/areas/portal/model/imports/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { downloadCsv } from '@/shared/lib/csv'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

const PAGE_SIZE = 10

type PreviewStepProps = {
  organizationId: string
  branchId: string
  record: ImportRecord
  onBackToMapping: () => void
  onContinueReview: () => void
}

function itemNameFromRow(row: ImportRow): string {
  const normalized = row.normalized_data?.local_name

  if (typeof normalized === 'string' && normalized.trim() !== '') {
    return normalized
  }

  const firstValue = Object.values(row.raw_data)[0]

  return firstValue !== undefined && String(firstValue).trim() !== '' ? String(firstValue) : '—'
}

function rowDetails(row: ImportRow): string {
  if (row.error_message) {
    return row.error_message
  }

  if (row.action === 'create' || row.action === 'update') {
    const parts = [
      `Qty ${normalizedText(row, 'quantity')}`,
      normalizedText(row, 'unit'),
      `Price ${normalizedText(row, 'price')}`,
    ]

    return parts.join(' · ')
  }

  return normalizedText(row, 'dosage_form')
}

export function PreviewStep({
  organizationId,
  branchId,
  record,
  onBackToMapping,
  onContinueReview,
}: PreviewStepProps) {
  const fieldId = useId()
  const [actionFilter, setActionFilter] = useState<'' | ImportRowAction>('')
  const [matchFilter, setMatchFilter] = useState<'' | ImportMatchStatus>('')
  const [page, setPage] = useState(1)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)

  const params = {
    action: actionFilter || undefined,
    match_status: matchFilter || undefined,
    page,
    per_page: PAGE_SIZE,
  }
  const rows = useImportRows(organizationId, branchId, record.id, params)
  const suggested = useImportRows(organizationId, branchId, record.id, {
    match_status: 'suggested',
    page: 1,
    per_page: 1,
  })
  const unmatchedCreate = useImportRows(organizationId, branchId, record.id, {
    match_status: 'unmatched',
    action: 'create',
    page: 1,
    per_page: 1,
  })
  const unmatchedUpdate = useImportRows(organizationId, branchId, record.id, {
    match_status: 'unmatched',
    action: 'update',
    page: 1,
    per_page: 1,
  })
  const needsReview =
    suggested.data && unmatchedCreate.data && unmatchedUpdate.data
      ? suggested.data.meta.total +
        unmatchedCreate.data.meta.total +
        unmatchedUpdate.data.meta.total
      : null

  const countCards = [
    { label: 'Create', value: record.counts.create, tone: 'text-status-in-stock' },
    { label: 'Update', value: record.counts.update, tone: 'text-primary' },
    { label: 'Skip', value: record.counts.skip, tone: 'text-muted-foreground' },
    { label: 'Reject', value: record.counts.reject, tone: 'text-status-out' },
    {
      label: 'Needs review',
      value: needsReview,
      tone: 'text-status-low',
    },
  ]

  const itemFieldLabels: Partial<Record<MappingFieldKey, string>> = {
    local_name: 'Name',
    quantity: 'Qty',
    availability: 'Status',
    unit: 'Unit',
    price: 'Price',
    low_stock_threshold: 'Low stock',
  }

  const columns: Array<DataTableColumn<ImportRow>> = [
    {
      key: 'row',
      header: 'Row',
      className: 'w-14',
      cell: (row) => <span className="text-xs text-muted-foreground">{row.row_number}</span>,
    },
    {
      key: 'item',
      header: 'Item',
      cell: (row) => (
        <div>
          <p className="font-medium">{itemNameFromRow(row)}</p>
          <p className="text-xs text-muted-foreground">
            {Object.entries(itemFieldLabels)
              .slice(1, 5)
              .map(([key, label]) => `${label}: ${normalizedText(row, key)}`)
              .join(' · ')}
          </p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      cell: (row) => (
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium',
            ROW_ACTION_META[row.action].className,
          )}
        >
          {ROW_ACTION_META[row.action].label}
        </span>
      ),
    },
    {
      key: 'match',
      header: 'Catalog match',
      cell: (row) => (
        <div className="space-y-0.5">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-medium',
              MATCH_STATUS_META[row.match_status].className,
            )}
          >
            {MATCH_STATUS_META[row.match_status].label}
          </span>
          {row.medicine ? (
            <p className="text-xs text-muted-foreground">
              {row.medicine.generic_name} · {row.medicine.dosage_form}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      cell: (row) => (
        <span
          className={cn(
            'text-xs',
            row.error_message ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {row.error_code ? `${row.error_code}: ${rowDetails(row)}` : rowDetails(row)}
        </span>
      ),
    },
  ]

  async function handleDownloadRejected() {
    setDownloadError(null)
    setDownloading(true)

    try {
      const rejected = await fetchAllRejectedRows(organizationId, branchId, record.id)

      if (rejected.length === 0) {
        setDownloadError('No rejected rows were found for this import.')
        return
      }

      downloadCsv(`rejected-rows-${record.id}.csv`, buildRejectedRowsCsv(rejected))
    } catch (caught) {
      setDownloadError(apiErrorMessage(caught, 'Could not download rejected rows.'))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section aria-labelledby={`${fieldId}-heading`} className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 id={`${fieldId}-heading`} className="text-base font-semibold">
              Preview
            </h2>
            <p className="text-xs text-muted-foreground">
              {record.original_filename} · {formatBytes(record.size_bytes)} · {record.total_rows}{' '}
              data rows · mode: {record.mode}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={downloading || record.counts.reject === 0}
            title={record.counts.reject === 0 ? 'This import has no rejected rows.' : undefined}
            onClick={() => void handleDownloadRejected()}
          >
            <Download aria-hidden="true" />
            {downloading ? 'Preparing…' : 'Download rejected rows (CSV)'}
          </Button>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {countCards.map((card) => (
            <div key={card.label} className="rounded-lg border bg-background p-3">
              <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
                {card.label}
              </dt>
              <dd className={cn('mt-1 text-xl font-semibold', card.tone)}>
                {card.value === null ? '…' : card.value}
              </dd>
            </div>
          ))}
        </dl>

        {record.mode === 'snapshot' ? (
          <Alert className="mt-4">
            <AlertDescription>{SNAPSHOT_BANNER}</AlertDescription>
          </Alert>
        ) : null}
        {downloadError ? (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {downloadError}
          </p>
        ) : null}
      </div>

      <div className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor={`${fieldId}-action-filter`} className="text-xs text-muted-foreground">
              Action
            </label>
            <select
              id={`${fieldId}-action-filter`}
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={actionFilter}
              onChange={(event) => {
                setActionFilter(event.target.value as '' | ImportRowAction)
                setPage(1)
              }}
            >
              <option value="">All actions</option>
              <option value="create">Create</option>
              <option value="update">Update</option>
              <option value="skip">Skip</option>
              <option value="reject">Reject</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${fieldId}-match-filter`} className="text-xs text-muted-foreground">
              Catalog match
            </label>
            <select
              id={`${fieldId}-match-filter`}
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={matchFilter}
              onChange={(event) => {
                setMatchFilter(event.target.value as '' | ImportMatchStatus)
                setPage(1)
              }}
            >
              <option value="">All match states</option>
              <option value="confirmed">Matched</option>
              <option value="suggested">Needs review</option>
              <option value="unmatched">Unmatched</option>
            </select>
          </div>
        </div>

        {rows.isError && !rows.data ? (
          (() => {
            const error = toApiError(rows.error)

            return (
              <ErrorState
                title="We could not load preview rows"
                message={error.message}
                requestId={error.requestId}
                onRetry={() => void rows.refetch()}
              />
            )
          })()
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows.data?.data ?? []}
              getRowKey={(row) => row.id}
              isLoading={rows.isPending}
              empty={
                <EmptyState
                  title="No rows match these filters"
                  description="Clear the filters to see all rows in this preview."
                  action={
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActionFilter('')
                        setMatchFilter('')
                        setPage(1)
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                />
              }
            />
            {rows.data ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <p className="text-muted-foreground">
                  Page {rows.data.meta.current_page} of {rows.data.meta.last_page} ·{' '}
                  {rows.data.meta.total} matching rows
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={rows.data.meta.current_page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={rows.data.meta.current_page >= rows.data.meta.last_page}
                    onClick={() =>
                      setPage((current) => Math.min(rows.data.meta.last_page, current + 1))
                    }
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBackToMapping}>
          Back to column mapping
        </Button>
        <Button type="button" onClick={onContinueReview}>
          Continue to match review
        </Button>
      </div>
    </section>
  )
}
