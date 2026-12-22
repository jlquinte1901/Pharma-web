import { useState, type FormEvent } from 'react'
import { useAdminOrganizationStatus, useAdminOrganizations } from '@/areas/admin/api/adminApi'
import { AdminConfirmDialog } from '@/areas/admin/components/AdminConfirmDialog'
import { AdminPagination } from '@/areas/admin/components/AdminPagination'
import { formatAdminDate, type AdminOrganization } from '@/areas/admin/model/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'

const PAGE_SIZE = 10

const STATUS_BADGE: Record<AdminOrganization['status'], string> = {
  pending: 'bg-status-low/10 text-status-low',
  active: 'bg-status-in-stock/10 text-status-in-stock',
  suspended: 'bg-status-out/10 text-status-out',
}

export function AdminOrganizationsPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [target, setTarget] = useState<{
    org: AdminOrganization
    next: 'active' | 'suspended'
  } | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const organizations = useAdminOrganizations({
    search: search || undefined,
    status: status || undefined,
    page,
    per_page: PAGE_SIZE,
  })
  const updateStatus = useAdminOrganizationStatus()

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  async function confirmStatus() {
    if (!target) {
      return
    }
    setConfirmError(null)
    setActionError(null)
    setNotice(null)
    try {
      await updateStatus.mutateAsync({ id: target.org.id, status: target.next })
      setNotice(`${target.org.name} is now ${target.next}.`)
      setTarget(null)
    } catch (caught) {
      setConfirmError(apiErrorMessage(caught, 'Could not change the organization status.'))
    }
  }

  const columns: Array<DataTableColumn<AdminOrganization>> = [
    {
      key: 'org',
      header: 'Organization',
      cell: (org) => (
        <div>
          <p className="font-medium">{org.name}</p>
          <p className="text-xs text-muted-foreground">
            {org.declared_business_name ?? 'No registered name'} ·{' '}
            {org.declared_address ?? 'No address'}
          </p>
          <p className="text-xs text-muted-foreground">{org.declared_email ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (org) => (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[org.status]}`}
        >
          {org.status}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'Branches / members / items',
      cell: (org) => (
        <span className="text-xs">
          {org.branches_count} branches · {org.members_count} members · {org.inventory_items_count}{' '}
          items
        </span>
      ),
    },
    {
      key: 'created',
      header: 'Created',
      cell: (org) => (
        <span className="text-xs text-muted-foreground">{formatAdminDate(org.created_at)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (org) => (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setTarget({ org, next: org.status === 'active' ? 'suspended' : 'active' })
            setConfirmError(null)
          }}
        >
          {org.status === 'active' ? 'Suspend' : 'Activate'}
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Organizations</h1>
        <p className="text-sm text-muted-foreground">
          Pharmacy organizations on the platform. Suspending hides their branches and listings from
          customer search.
        </p>
      </div>

      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
        <form className="flex flex-1 flex-wrap gap-2" onSubmit={submitSearch}>
          <Input
            aria-label="Search organizations"
            placeholder="Search name, business name, email"
            className="max-w-xs"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>
        <label htmlFor="org-status-filter" className="text-xs text-muted-foreground">
          Status
        </label>
        <select
          id="org-status-filter"
          className="h-8 rounded-lg border bg-background px-2 text-xs"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {organizations.isError && !organizations.data ? (
        (() => {
          const error = toApiError(organizations.error)
          return (
            <ErrorState
              title="We could not load organizations"
              message={error.message}
              requestId={error.requestId}
              onRetry={() => void organizations.refetch()}
            />
          )
        })()
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={organizations.data?.data ?? []}
            getRowKey={(org) => org.id}
            isLoading={organizations.isPending}
            empty={
              <EmptyState
                title="No organizations found"
                description="Try clearing the search or status filter."
              />
            }
          />
          {organizations.data ? (
            <AdminPagination
              page={organizations.data.meta.current_page}
              lastPage={organizations.data.meta.last_page}
              total={organizations.data.meta.total}
              label="organizations"
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}

      <AdminConfirmDialog
        open={target !== null}
        title={
          target?.next === 'suspended'
            ? `Suspend ${target?.org.name}?`
            : `Activate ${target?.org.name}?`
        }
        description={
          target?.next === 'suspended'
            ? 'Suspended organizations and their branches disappear from customer search until reactivated. Reason is recorded in the audit log by the backend as a status change.'
            : 'Activating makes the organization visible in customer search again. The owner must have a verified email.'
        }
        confirmLabel={
          target?.next === 'suspended' ? 'Suspend organization' : 'Activate organization'
        }
        pending={updateStatus.isPending}
        error={confirmError}
        onConfirm={() => void confirmStatus()}
        onClose={() => setTarget(null)}
      />
    </div>
  )
}
