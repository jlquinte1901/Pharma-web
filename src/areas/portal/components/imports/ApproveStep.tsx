import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, RefreshCw } from 'lucide-react'
import { useApproveImport, useCancelImport } from '@/areas/portal/api/importMutations'
import {
  SNAPSHOT_BANNER,
  formatBytes,
  importStatusMeta,
  isDuplicateFileError,
} from '@/areas/portal/model/imports/helpers'
import type { ImportRecord } from '@/areas/portal/model/imports/types'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'

type ApproveStepProps = {
  organizationId: string
  branchId: string
  record: ImportRecord
  refreshing: boolean
  onBack: () => void
  onRefresh: () => void
}

function CountGrid({ record }: { record: ImportRecord }) {
  const cards = [
    { label: 'Created', value: record.counts.create, tone: 'text-status-in-stock' },
    { label: 'Updated', value: record.counts.update, tone: 'text-primary' },
    { label: 'Skipped', value: record.counts.skip, tone: 'text-muted-foreground' },
    { label: 'Rejected', value: record.counts.reject, tone: 'text-status-out' },
  ]

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-lg border bg-background p-3">
          <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
            {card.label}
          </dt>
          <dd className={`mt-1 text-xl font-semibold ${card.tone}`}>{card.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ApproveStep({
  organizationId,
  branchId,
  record,
  refreshing,
  onBack,
  onRefresh,
}: ApproveStepProps) {
  const headingId = useId()
  const approve = useApproveImport(organizationId, branchId, record.id)
  const cancel = useCancelImport(organizationId, branchId, record.id)
  const [reviewed, setReviewed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const basePath = workspacePath(organizationId, branchId)
  const inventoryPath = `${basePath}/inventory`
  const historyPath = `${basePath}/imports`
  const newImportPath = `${basePath}/imports/new`
  const statusMeta = importStatusMeta(record.status)

  async function runApprove(force: boolean) {
    setError(null)
    setDuplicateMessage(null)

    try {
      await approve.mutateAsync({ force })
    } catch (caught) {
      if (isDuplicateFileError(caught)) {
        const fieldMessage = apiFieldErrors(caught).file
        setDuplicateMessage(
          fieldMessage ??
            'This file has already been applied to this branch. You can apply it again on purpose.',
        )
        return
      }

      setError(apiErrorMessage(caught, 'Could not approve this import.'))
    }
  }

  async function runCancel() {
    setError(null)

    try {
      await cancel.mutateAsync()
      setConfirmCancel(false)
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not cancel this import.'))
    }
  }

  if (record.status === 'completed') {
    return (
      <section aria-labelledby={headingId} className="space-y-4 rounded-xl border bg-card p-4">
        <div className="flex items-start gap-2">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 text-status-in-stock" />
          <div>
            <h2 id={headingId} className="text-base font-semibold">
              Import completed
            </h2>
            <p className="text-xs text-muted-foreground">
              {record.original_filename} · {formatBytes(record.size_bytes)} · mode: {record.mode}
            </p>
          </div>
        </div>

        <CountGrid record={record} />

        {record.mode === 'snapshot' ? (
          <Alert>
            <AlertDescription>{SNAPSHOT_BANNER}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Link className={buttonVariants()} to={inventoryPath}>
            Open inventory
          </Link>
          <Link className={buttonVariants({ variant: 'outline' })} to={newImportPath}>
            Start another import
          </Link>
          <Link className={buttonVariants({ variant: 'ghost' })} to={historyPath}>
            Import history
          </Link>
        </div>
      </section>
    )
  }

  if (record.status === 'approved' || record.status === 'loading') {
    return (
      <section
        aria-labelledby={headingId}
        className="space-y-4 rounded-xl border bg-card p-4"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id={headingId} className="text-base font-semibold">
              {statusMeta.label}
            </h2>
            <p className="text-xs text-muted-foreground">
              Approved — loading rows into inventory for this branch. You can leave this page; the
              import continues on the server and resumes from history.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={refreshing}
            onClick={onRefresh}
          >
            <RefreshCw aria-hidden="true" className={refreshing ? 'animate-spin' : undefined} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        </div>
        <CountGrid record={record} />
        <p className="text-xs text-muted-foreground">
          Status: {statusMeta.label}. Checking automatically every few seconds…
        </p>
      </section>
    )
  }

  if (record.status === 'cancelled' || record.status === 'expired' || record.status === 'failed') {
    return (
      <section aria-labelledby={headingId} className="space-y-4 rounded-xl border bg-card p-4">
        <div>
          <h2 id={headingId} className="text-base font-semibold">
            Import {statusMeta.label.toLowerCase()}
          </h2>
          <p className="text-xs text-muted-foreground">
            {record.original_filename}
            {record.failure_message ? ` — ${record.failure_message}` : ''}
          </p>
        </div>
        {record.status === 'cancelled' ? (
          <Alert>
            <AlertDescription>
              This import was cancelled before loading. No stock quantities were changed.
            </AlertDescription>
          </Alert>
        ) : null}
        {record.status === 'failed' && record.failure_message ? (
          <Alert variant="destructive">
            <AlertDescription>{record.failure_message}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Link className={buttonVariants()} to={newImportPath}>
            Start a new import
          </Link>
          <Link className={buttonVariants({ variant: 'outline' })} to={historyPath}>
            Import history
          </Link>
        </div>
      </section>
    )
  }

  // Previewed: show the approval summary and actions.
  const cannotApprove = record.counts.reject >= record.total_rows && record.total_rows > 0

  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-xl border bg-card p-4">
      <div>
        <h2 id={headingId} className="text-base font-semibold">
          Approve and load
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {record.original_filename} · {formatBytes(record.size_bytes)} · mode: {record.mode} ·
          uploaded by {record.uploaded_by?.name ?? '—'}
        </p>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {duplicateMessage ? (
        <Alert>
          <AlertDescription className="space-y-2">
            <p>{duplicateMessage}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={approve.isPending}
                onClick={() => void runApprove(true)}
              >
                Apply this file again anyway
              </Button>
              <Link className={buttonVariants({ size: 'sm', variant: 'ghost' })} to={historyPath}>
                Back to import history
              </Link>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      <CountGrid record={record} />

      {record.mode === 'snapshot' ? (
        <Alert>
          <AlertDescription>{SNAPSHOT_BANNER}</AlertDescription>
        </Alert>
      ) : null}

      {cannotApprove ? (
        <EmptyState
          title="Nothing to load"
          description="Every row in this file was rejected, so there is nothing to approve. Fix the file and upload it again."
          action={
            <Link className={buttonVariants()} to={newImportPath}>
              Start a new import
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
            <p>
              Approving loads <strong>{record.counts.create}</strong> new and{' '}
              <strong>{record.counts.update}</strong> updated rows into this branch's inventory.
            </p>
            <p>
              Skipped ({record.counts.skip}) and rejected ({record.counts.reject}) rows are not
              applied. Existing items are never deleted; snapshot flags missing items instead.
            </p>
          </div>

          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={reviewed}
              disabled={approve.isPending || cancel.isPending}
              className="mt-0.5"
              onChange={(event) => setReviewed(event.target.checked)}
            />
            <span>
              I reviewed the preview and confirmed the catalog matches. Load this file into
              inventory.
            </span>
          </label>

          {confirmCancel ? (
            <Alert>
              <AlertDescription className="space-y-2">
                <p>
                  Cancel this import? Nothing will be loaded and no stock will change. You can
                  upload the file again later.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={cancel.isPending}
                    onClick={() => void runCancel()}
                  >
                    {cancel.isPending ? 'Cancelling…' : 'Yes, cancel import'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={cancel.isPending}
                    onClick={() => setConfirmCancel(false)}
                  >
                    Keep import
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" onClick={onBack}>
                Back to match review
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={cancel.isPending || approve.isPending}
                onClick={() => setConfirmCancel(true)}
              >
                Cancel import
              </Button>
            </div>
            <Button
              type="button"
              disabled={!reviewed || approve.isPending || cancel.isPending}
              onClick={() => void runApprove(false)}
            >
              {approve.isPending ? 'Approving…' : 'Approve and load'}
            </Button>
          </div>
        </>
      )}
    </section>
  )
}
