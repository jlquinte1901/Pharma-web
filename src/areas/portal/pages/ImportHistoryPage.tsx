import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useDeleteImportTemplate } from '@/areas/portal/api/importMutations'
import { useImports, useImportTemplates } from '@/areas/portal/api/importQueries'
import { useBranches } from '@/areas/portal/api/useBranches'
import { Pagination } from '@/areas/portal/components/Pagination'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import { formatBytes, importStatusMeta } from '@/areas/portal/model/imports/helpers'
import type { ImportRecord, ImportStatus } from '@/areas/portal/model/imports/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

const PAGE_SIZE = 10

const STATUS_OPTIONS: ImportStatus[] = [
  'uploaded',
  'parsing',
  'previewed',
  'approved',
  'loading',
  'completed',
  'failed',
  'cancelled',
  'expired',
]

export function ImportHistoryPage() {
  const { organizationId = '', branchId = '' } = useParams()
  const basePath = workspacePath(organizationId, branchId)
  const me = useMe()
  const branches = useBranches(organizationId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const allowed =
    membership?.role === 'owner' || Boolean(membership?.permissions.includes('inventory.import'))

  const [statusFilter, setStatusFilter] = useState<'' | ImportStatus>('')
  const [page, setPage] = useState(1)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [templateNotice, setTemplateNotice] = useState<string | null>(null)

  const imports = useImports(
    organizationId,
    branchId,
    {
      status: statusFilter || undefined,
      page,
      per_page: PAGE_SIZE,
    },
    allowed,
  )
  const templates = useImportTemplates(organizationId, branchId, allowed)
  const deleteTemplate = useDeleteImportTemplate(organizationId, branchId)

  if (!me.data) {
    return null
  }

  if (!allowed) {
    return (
      <PortalForbidden description="Your account needs the inventory.import permission to view import history or templates." />
    )
  }

  const branchName = branches.data?.find((branch) => branch.id === branchId)?.name ?? 'Branch'

  async function handleDeleteTemplate(templateId: string, name: string) {
    setTemplateError(null)
    setTemplateNotice(null)

    try {
      await deleteTemplate.mutateAsync(templateId)
      setTemplateNotice(`Deleted template “${name}”.`)
    } catch (caught) {
      setTemplateError(apiErrorMessage(caught, 'Could not delete the template.'))
    }
  }

  const columns: Array<DataTableColumn<ImportRecord>> = [
    {
      key: 'file',
      header: 'File',
      cell: (record) => (
        <div>
          <Link
            className="font-medium underline-offset-4 hover:underline"
            to={`${basePath}/imports/${record.id}`}
          >
            {record.original_filename}
          </Link>
          <p className="text-xs text-muted-foreground">
            {formatBytes(record.size_bytes)} · {record.mode} · {record.uploaded_by?.name ?? '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (record) => {
        const meta = importStatusMeta(record.status)
        return (
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${meta.className}`}>
            {meta.label}
          </span>
        )
      },
    },
    {
      key: 'rows',
      header: 'Rows',
      cell: (record) => (
        <div className="text-xs">
          <p>{record.total_rows} total</p>
          <p className="text-muted-foreground">
            +{record.counts.create} new · {record.counts.update} upd · {record.counts.skip} skip ·{' '}
            {record.counts.reject} rej
          </p>
        </div>
      ),
    },
    {
      key: 'created',
      header: 'Created',
      cell: (record) => (
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {record.created_at ?? '—'}
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      cell: (record) => (
        <Link
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
          to={`${basePath}/imports/${record.id}`}
        >
          {record.status === 'previewed' ? 'Resume' : 'Open'}
        </Link>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {membership?.organization.name}
          </p>
          <h1 className="text-2xl font-semibold">Imports</h1>
          <p className="text-sm text-muted-foreground">
            {branchName} · upload stock files, review previews, and manage saved column templates.
          </p>
        </div>
        <Link className={buttonVariants()} to={`${basePath}/imports/new`}>
          <Plus aria-hidden="true" />
          New import
        </Link>
      </div>

      <section aria-labelledby="import-history-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="import-history-heading" className="text-lg font-semibold">
            Import history
          </h2>
          <div className="flex items-center gap-2">
            <label htmlFor="import-status-filter" className="text-xs text-muted-foreground">
              Status
            </label>
            <select
              id="import-status-filter"
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value as '' | ImportStatus)
                setPage(1)
              }}
            >
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {importStatusMeta(status).label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {imports.isError && !imports.data ? (
          (() => {
            const error = toApiError(imports.error)

            return (
              <ErrorState
                title="We could not load import history"
                message={error.message}
                requestId={error.requestId}
                onRetry={() => void imports.refetch()}
              />
            )
          })()
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={imports.data?.data ?? []}
              getRowKey={(record) => record.id}
              isLoading={imports.isPending}
              empty={
                <EmptyState
                  title="No imports yet"
                  description="Upload a CSV, XLSX, or ODS stock file to preview it before changing inventory."
                  action={
                    <Link className={buttonVariants()} to={`${basePath}/imports/new`}>
                      Start the first import
                    </Link>
                  }
                />
              }
            />
            {imports.data ? (
              <Pagination
                page={imports.data.meta.current_page}
                lastPage={imports.data.meta.last_page}
                total={imports.data.meta.total}
                label="imports"
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="import-templates-heading" className="space-y-3">
        <div>
          <h2 id="import-templates-heading" className="text-lg font-semibold">
            Saved mapping templates
          </h2>
          <p className="text-xs text-muted-foreground">
            Templates remember which file columns map to medicine name, quantity, price, and other
            fields. They are saved per branch from the column mapping step.
          </p>
        </div>

        {templateError ? (
          <Alert variant="destructive">
            <AlertDescription>{templateError}</AlertDescription>
          </Alert>
        ) : null}
        {templateNotice ? (
          <Alert>
            <AlertDescription>{templateNotice}</AlertDescription>
          </Alert>
        ) : null}

        {templates.isPending ? (
          <p className="text-sm text-muted-foreground">Loading templates…</p>
        ) : templates.isError ? (
          (() => {
            const error = toApiError(templates.error)

            return (
              <ErrorState
                title="We could not load templates"
                message={error.message}
                requestId={error.requestId}
                onRetry={() => void templates.refetch()}
              />
            )
          })()
        ) : (templates.data?.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No saved templates for this branch yet. Save one while reviewing column mapping during
            an import.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {templates.data?.map((template) => (
              <li
                key={template.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border bg-card p-4"
              >
                <div>
                  <p className="text-sm font-semibold">{template.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {Object.keys(template.column_mapping).length} mapped fields · saved{' '}
                    {template.created_at ?? '—'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={`Delete template ${template.name}`}
                  disabled={deleteTemplate.isPending}
                  onClick={() => void handleDeleteTemplate(template.id, template.name)}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
