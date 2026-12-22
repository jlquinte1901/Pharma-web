import { useEffect, useId, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download, RefreshCw } from 'lucide-react'
import { useAuditLogs } from '@/areas/portal/api/reportQueries'
import { Pagination } from '@/areas/portal/components/Pagination'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import { buildAuditCsv } from '@/areas/portal/model/reports/export'
import {
  formatAuditValue,
  reportActionLabel,
  type AuditLogEntry,
} from '@/areas/portal/model/reports/types'
import { toApiError } from '@/shared/api/errors'
import { downloadCsv } from '@/shared/lib/csv'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

const PAGE_SIZE = 10

function formatWhen(value: string | null): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export function AuditLogPage() {
  const { organizationId = '' } = useParams()
  const fieldId = useId()
  const me = useMe()
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const isOwner = membership?.role === 'owner'

  const [actionFilter, setActionFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)
  const [exportError, setExportError] = useState<string | null>(null)

  useEffect(() => {
    setPage(1)
  }, [actionFilter, fromDate, toDate])

  const logs = useAuditLogs(
    organizationId,
    {
      action: actionFilter.trim() || undefined,
      from: fromDate || undefined,
      to: toDate || undefined,
      page,
      per_page: PAGE_SIZE,
    },
    isOwner,
  )

  if (!me.data) {
    return null
  }

  if (!isOwner) {
    return <PortalForbidden description="The audit log is only available to pharmacy owners." />
  }

  function exportLogs() {
    try {
      downloadCsv('audit-log.csv', buildAuditCsv(logs.data?.data ?? []))
      setExportError(null)
    } catch {
      setExportError('Could not build the CSV export.')
    }
  }

  const columns: Array<DataTableColumn<AuditLogEntry>> = [
    {
      key: 'when',
      header: 'When',
      cell: (entry) => (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {formatWhen(entry.created_at)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Who',
      cell: (entry) => (
        <div className="text-xs">
          <p className="font-medium">{entry.actor?.name ?? 'System'}</p>
          {entry.actor?.email ? <p className="text-muted-foreground">{entry.actor.email}</p> : null}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      cell: (entry) => (
        <div className="space-y-0.5">
          <p className="text-xs font-medium">{reportActionLabel(entry.action)}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{entry.action}</p>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Subject',
      cell: (entry) => (
        <div className="text-xs break-all text-muted-foreground">
          <p>{entry.subject_type ?? '—'}</p>
          <p className="font-mono text-[11px]">{entry.subject_id ?? ''}</p>
        </div>
      ),
    },
    {
      key: 'changes',
      header: 'Before → after (text)',
      cell: (entry) => (
        <div className="max-w-md space-y-1 text-[11px] break-all whitespace-pre-wrap text-muted-foreground">
          {entry.before ? <p>Before: {formatAuditValue(entry.before)}</p> : null}
          {entry.after ? <p>After: {formatAuditValue(entry.after)}</p> : null}
          {!entry.before && !entry.after ? <p>—</p> : null}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {membership?.organization.name} · Owner only
          </p>
          <h1 className="text-2xl font-semibold">Audit log</h1>
          <p className="text-sm text-muted-foreground">
            Read-only record of security-relevant actions in this organization. Values are shown as
            plain text.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={logs.isFetching}
            onClick={() => void logs.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={logs.isFetching ? 'animate-spin' : undefined}
            />
            {logs.isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={(logs.data?.data.length ?? 0) === 0}
            onClick={exportLogs}
          >
            <Download aria-hidden="true" />
            Export audit CSV
          </Button>
        </div>
      </div>

      <div className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-action`}>Action contains</Label>
          <Input
            id={`${fieldId}-action`}
            placeholder="e.g. inventory or import"
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
          />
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
      </div>

      {exportError ? (
        <p role="alert" className="text-xs text-destructive">
          {exportError}
        </p>
      ) : null}

      {logs.isError && !logs.data ? (
        (() => {
          const error = toApiError(logs.error)

          return (
            <ErrorState
              title="We could not load the audit log"
              message={error.message}
              requestId={error.requestId}
              onRetry={() => void logs.refetch()}
            />
          )
        })()
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={logs.data?.data ?? []}
            getRowKey={(entry) => entry.id}
            isLoading={logs.isPending}
            empty={
              <EmptyState
                title="No audit entries"
                description="No logged actions match these filters."
              />
            }
          />
          {logs.data ? (
            <Pagination
              page={logs.data.meta.current_page}
              lastPage={logs.data.meta.last_page}
              total={logs.data.meta.total}
              label="audit entries"
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
