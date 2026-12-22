import { useState, type FormEvent } from 'react'
import {
  useAdminBranches,
  useAdminBranchStatus,
  useAdminVerifyBranchLocation,
} from '@/areas/admin/api/adminApi'
import { AdminConfirmDialog } from '@/areas/admin/components/AdminConfirmDialog'
import { AdminPagination } from '@/areas/admin/components/AdminPagination'
import type { AdminBranch } from '@/areas/admin/model/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'

const PAGE_SIZE = 10

type BranchAction = {
  branch: AdminBranch
  kind: 'verify' | 'status'
  nextStatus?: 'active' | 'suspended'
}

export function AdminBranchesPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [verification, setVerification] = useState('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [action, setAction] = useState<BranchAction | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const branches = useAdminBranches({
    search: search || undefined,
    status: status || undefined,
    verification_status: verification || undefined,
    page,
    per_page: PAGE_SIZE,
  })
  const updateStatus = useAdminBranchStatus()
  const verifyLocation = useAdminVerifyBranchLocation()

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setPage(1)
  }

  const pending = action?.kind === 'verify' ? verifyLocation.isPending : updateStatus.isPending

  async function confirmAction() {
    if (!action) {
      return
    }
    setConfirmError(null)
    setActionError(null)
    setNotice(null)

    try {
      if (action.kind === 'verify') {
        await verifyLocation.mutateAsync(action.branch.id)
        setNotice(`Location verified for ${action.branch.name}.`)
      } else if (action.nextStatus) {
        await updateStatus.mutateAsync({ id: action.branch.id, status: action.nextStatus })
        setNotice(`${action.branch.name} is now ${action.nextStatus}.`)
      }
      setAction(null)
    } catch (caught) {
      setConfirmError(apiErrorMessage(caught, 'Could not complete this action.'))
    }
  }

  const columns: Array<DataTableColumn<AdminBranch>> = [
    {
      key: 'branch',
      header: 'Branch',
      cell: (branch) => (
        <div>
          <p className="font-medium">{branch.name}</p>
          <p className="text-xs text-muted-foreground">{branch.organization.name}</p>
          <p className="text-xs text-muted-foreground">
            {branch.address.line_1}, {branch.address.city_municipality}, {branch.address.province}
          </p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      cell: (branch) => (
        <div className="space-y-1 text-xs">
          <p
            className={
              branch.verification_status === 'verified'
                ? 'font-medium text-status-in-stock'
                : 'font-medium text-muted-foreground'
            }
          >
            {branch.verification_status === 'verified' ? 'Verified' : 'Declared'}
          </p>
          <p className="text-muted-foreground">
            {branch.location?.lat !== null && branch.location?.lat !== undefined
              ? `${branch.location.lat.toFixed(4)}, ${branch.location.lng?.toFixed(4)}`
              : 'No pin set'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (branch) => (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
            branch.status === 'active'
              ? 'bg-status-in-stock/10 text-status-in-stock'
              : branch.status === 'suspended'
                ? 'bg-status-out/10 text-status-out'
                : 'bg-status-low/10 text-status-low'
          }`}
        >
          {branch.status}
        </span>
      ),
    },
    {
      key: 'counts',
      header: 'Items / staff',
      cell: (branch) => (
        <span className="text-xs">
          {branch.published_items_count}/{branch.inventory_items_count} published ·{' '}
          {branch.assigned_staff_count} staff
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (branch) => (
        <div className="flex flex-wrap gap-2">
          {branch.verification_status === 'declared' ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setAction({ branch, kind: 'verify' })
                setConfirmError(null)
              }}
            >
              Verify location
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setAction({
                branch,
                kind: 'status',
                nextStatus: branch.status === 'active' ? 'suspended' : 'active',
              })
              setConfirmError(null)
            }}
          >
            {branch.status === 'active' ? 'Suspend' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ]

  const dialogTitle = action
    ? action.kind === 'verify'
      ? `Verify location for ${action.branch.name}?`
      : action.nextStatus === 'suspended'
        ? `Suspend ${action.branch.name}?`
        : `Activate ${action.branch.name}?`
    : ''

  const dialogDescription = action
    ? action.kind === 'verify'
      ? 'Verifying confirms an admin checked this branch location. This is the only place a branch becomes “Verified”.'
      : action.nextStatus === 'suspended'
        ? 'Suspending hides this branch from customer search until it is reactivated.'
        : 'Activating makes this branch visible to customer search again.'
    : ''

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Branches</h1>
        <p className="text-sm text-muted-foreground">
          Review branch locations and status. Location verification can only be granted here.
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
            aria-label="Search branches"
            placeholder="Search name, city, province"
            className="max-w-xs"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>
        <select
          aria-label="Branch status filter"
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
        <select
          aria-label="Verification filter"
          className="h-8 rounded-lg border bg-background px-2 text-xs"
          value={verification}
          onChange={(event) => {
            setVerification(event.target.value)
            setPage(1)
          }}
        >
          <option value="">All locations</option>
          <option value="declared">Declared</option>
          <option value="verified">Verified</option>
        </select>
      </div>

      {branches.isError && !branches.data ? (
        (() => {
          const error = toApiError(branches.error)
          return (
            <ErrorState
              title="We could not load branches"
              message={error.message}
              requestId={error.requestId}
              onRetry={() => void branches.refetch()}
            />
          )
        })()
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={branches.data?.data ?? []}
            getRowKey={(branch) => branch.id}
            isLoading={branches.isPending}
            empty={<EmptyState title="No branches found" description="Try clearing the filters." />}
          />
          {branches.data ? (
            <AdminPagination
              page={branches.data.meta.current_page}
              lastPage={branches.data.meta.last_page}
              total={branches.data.meta.total}
              label="branches"
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}

      <AdminConfirmDialog
        open={action !== null}
        title={dialogTitle}
        description={dialogDescription}
        confirmLabel={
          action?.kind === 'verify'
            ? 'Verify location'
            : action?.nextStatus === 'suspended'
              ? 'Suspend branch'
              : 'Activate branch'
        }
        pending={pending}
        error={confirmError}
        onConfirm={() => void confirmAction()}
        onClose={() => setAction(null)}
      />
    </div>
  )
}
