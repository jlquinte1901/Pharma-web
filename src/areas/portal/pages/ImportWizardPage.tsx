import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Loader2, RefreshCw } from 'lucide-react'
import { useBranches } from '@/areas/portal/api/useBranches'
import { useImport, useImportTemplates } from '@/areas/portal/api/importQueries'
import { useUploadImport } from '@/areas/portal/api/importMutations'
import { ApproveStep } from '@/areas/portal/components/imports/ApproveStep'
import { ImportStepper } from '@/areas/portal/components/imports/ImportStepper'
import { MappingStep } from '@/areas/portal/components/imports/MappingStep'
import { MatchReviewStep } from '@/areas/portal/components/imports/MatchReviewStep'
import { PreviewStep } from '@/areas/portal/components/imports/PreviewStep'
import { UploadStep } from '@/areas/portal/components/imports/UploadStep'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import {
  MODE_OPTIONS,
  formatBytes,
  importStatusMeta,
  isImportBusy,
  pollIntervalFor,
  stepForImport,
  type ImportStep,
} from '@/areas/portal/model/imports/helpers'
import type { ImportMode, ImportRecord, ImportStatus } from '@/areas/portal/model/imports/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

function maxReachableStep(record: ImportRecord | null): ImportStep {
  if (!record) {
    return 1
  }

  if (record.status === 'previewed') {
    return 6
  }

  if (
    record.status === 'approved' ||
    record.status === 'loading' ||
    record.status === 'completed' ||
    record.status === 'cancelled'
  ) {
    return 6
  }

  if (record.status === 'failed') {
    return record.approved_at ? 6 : 1
  }

  if (record.status === 'expired') {
    return 1
  }

  return 2
}

export function ImportWizardPage() {
  const { organizationId = '', branchId = '', importId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const basePath = workspacePath(organizationId, branchId)
  const me = useMe()
  const branches = useBranches(organizationId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const allowed =
    membership?.role === 'owner' || Boolean(membership?.permissions.includes('inventory.import'))

  const detail = useImport(organizationId, branchId, importId, allowed)
  const templates = useImportTemplates(organizationId, branchId, allowed)
  const upload = useUploadImport(organizationId, branchId)

  const [step, setStep] = useState<ImportStep>(importId ? 2 : 1)
  const [hydratedId, setHydratedId] = useState<string | null>(null)
  const [pollAttempts, setPollAttempts] = useState(0)
  const [hidden, setHidden] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const previousStatusRef = useRef<ImportStatus | null>(null)

  const record = detail.data
  const recordStatus = record?.status
  const locationState = location.state as { templateId?: string | null } | null
  const initialTemplateId = locationState?.templateId ?? null

  useEffect(() => {
    const onVisibilityChange = () => setHidden(document.hidden)
    onVisibilityChange()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  useEffect(() => {
    setPollAttempts(0)
  }, [recordStatus])

  const refetchImport = detail.refetch

  useEffect(() => {
    if (!recordStatus || !isImportBusy(recordStatus)) {
      return
    }

    const interval = pollIntervalFor(recordStatus, pollAttempts, hidden)

    if (interval === null) {
      return
    }

    const timer = window.setTimeout(() => {
      setPollAttempts((current) => current + 1)
      void refetchImport()
    }, interval)

    return () => window.clearTimeout(timer)
  }, [recordStatus, pollAttempts, hidden, refetchImport])

  useEffect(() => {
    if (!record) {
      return
    }

    const previous = previousStatusRef.current

    if (hydratedId !== record.id) {
      setHydratedId(record.id)
      setStep(stepForImport(record))
      previousStatusRef.current = record.status
      return
    }

    if (record.status === previous) {
      return
    }

    if (
      record.status === 'previewed' &&
      previous !== null &&
      isImportBusy(previous) &&
      step === 2
    ) {
      setStep(3)
    }

    if (
      record.status === 'approved' ||
      record.status === 'loading' ||
      record.status === 'completed' ||
      record.status === 'cancelled' ||
      (record.status === 'failed' && record.approved_at)
    ) {
      setStep(6)
    }

    previousStatusRef.current = record.status
  }, [record, hydratedId, step])

  if (!me.data) {
    return null
  }

  if (!allowed) {
    return (
      <PortalForbidden description="Your account needs the inventory.import permission to upload or review stock imports." />
    )
  }

  const branchName = branches.data?.find((branch) => branch.id === branchId)?.name ?? 'this branch'
  const statusMeta = record ? importStatusMeta(record.status) : null

  async function handleUpload(input: { file: File; mode: ImportMode; templateId: string | null }) {
    setUploadError(null)

    try {
      const created = await upload.mutateAsync({ file: input.file, mode: input.mode })
      navigate(`${basePath}/imports/${created.id}`, {
        replace: true,
        state: { templateId: input.templateId },
      })
    } catch (caught) {
      setUploadError(apiErrorMessage(caught, 'The file could not be uploaded.'))
    }
  }

  function selectStep(next: ImportStep) {
    if (next === 1) {
      navigate(`${basePath}/imports/new`)
      return
    }

    setStep(next)
  }

  function renderStep() {
    if (!importId) {
      return (
        <UploadStep
          branchName={branchName}
          templates={templates.data ?? []}
          uploading={upload.isPending}
          serverError={uploadError}
          onUpload={(input) => void handleUpload(input)}
        />
      )
    }

    if (detail.isPending && !record) {
      return <p className="text-sm text-muted-foreground">Loading import…</p>
    }

    if (detail.isError && !record) {
      const error = toApiError(detail.error)

      if (error.status === 404) {
        return (
          <EmptyState
            title="Import not found"
            description="This import may have been removed or belongs to another branch."
            action={
              <Link className={buttonVariants()} to={`${basePath}/imports`}>
                Back to import history
              </Link>
            }
          />
        )
      }

      return (
        <ErrorState
          title="We could not load this import"
          message={error.message}
          requestId={error.requestId}
          onRetry={() => void detail.refetch()}
        />
      )
    }

    if (!record) {
      return null
    }

    const busy = isImportBusy(record.status)
    const modeLabel =
      MODE_OPTIONS.find((option) => option.value === record.mode)?.label ?? record.mode

    if (step === 2) {
      if (record.status === 'previewed') {
        return (
          <div className="space-y-4 rounded-xl border bg-card p-4">
            <p className="text-sm font-medium">Parsing finished — the preview is ready.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => setStep(3)}>
                Review column mapping
              </Button>
              <Button type="button" variant="outline" onClick={() => setStep(4)}>
                Go to preview
              </Button>
            </div>
          </div>
        )
      }

      if (record.status === 'failed' || record.status === 'expired') {
        return (
          <div className="space-y-4 rounded-xl border bg-card p-4">
            <Alert variant="destructive">
              <AlertDescription>
                {record.failure_message ??
                  'This import could not be parsed. Check the file and upload it again.'}
              </AlertDescription>
            </Alert>
            <p className="text-xs text-muted-foreground">
              {record.original_filename} · {formatBytes(record.size_bytes)} · {modeLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className={buttonVariants()} to={`${basePath}/imports/new`}>
                Upload a new file
              </Link>
              <Link className={buttonVariants({ variant: 'outline' })} to={`${basePath}/imports`}>
                Import history
              </Link>
            </div>
          </div>
        )
      }

      return (
        <div role="status" aria-live="polite" className="space-y-4 rounded-xl border bg-card p-4">
          <div className="flex items-start gap-3">
            <Loader2 aria-hidden="true" className="mt-0.5 size-5 animate-spin text-primary" />
            <div>
              <p className="text-sm font-semibold">
                {busy ? statusMeta?.label : 'Working…'} — {record.original_filename}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatBytes(record.size_bytes)} · {modeLabel}. We check the server every 2 seconds
                (backing off to 5 seconds) and stop when the tab is hidden or parsing finishes.
              </p>
            </div>
          </div>

          {pollAttempts >= 5 ? (
            <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Still waiting for the parser. Make sure a queue worker is running on the backend (
              <code>php artisan queue:work</code>) and that <code>QUEUE_CONNECTION</code> is
              configured.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={detail.isFetching}
              onClick={() => void detail.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={detail.isFetching ? 'animate-spin' : undefined}
              />
              {detail.isFetching ? 'Refreshing…' : 'Refresh now'}
            </Button>
            <Link
              className={buttonVariants({ size: 'sm', variant: 'ghost' })}
              to={`${basePath}/imports`}
            >
              Import history
            </Link>
          </div>
        </div>
      )
    }

    if (record.status !== 'previewed') {
      if (
        step === 6 ||
        record.status === 'approved' ||
        record.status === 'loading' ||
        record.status === 'completed' ||
        record.status === 'cancelled'
      ) {
        return (
          <ApproveStep
            organizationId={organizationId}
            branchId={branchId}
            record={record}
            refreshing={detail.isFetching}
            onBack={() => setStep(5)}
            onRefresh={() => void detail.refetch()}
          />
        )
      }

      return null
    }

    switch (step) {
      case 3:
        return (
          <MappingStep
            organizationId={organizationId}
            branchId={branchId}
            record={record}
            templates={templates.data ?? []}
            initialTemplateId={initialTemplateId}
            onContinue={() => setStep(4)}
            onBack={() => navigate(`${basePath}/imports/new`)}
          />
        )
      case 4:
        return (
          <PreviewStep
            organizationId={organizationId}
            branchId={branchId}
            record={record}
            onBackToMapping={() => setStep(3)}
            onContinueReview={() => setStep(5)}
          />
        )
      case 5:
        return (
          <MatchReviewStep
            organizationId={organizationId}
            branchId={branchId}
            record={record}
            onBack={() => setStep(4)}
            onContinue={() => setStep(6)}
          />
        )
      default:
        return (
          <ApproveStep
            organizationId={organizationId}
            branchId={branchId}
            record={record}
            refreshing={detail.isFetching}
            onBack={() => setStep(5)}
            onRefresh={() => void detail.refetch()}
          />
        )
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <Link
          className="text-sm text-muted-foreground underline underline-offset-4"
          to={`${basePath}/imports`}
        >
          ← Import history
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Import stock</h1>
        <p className="text-sm text-muted-foreground">
          {branchName}
          {record ? (
            <>
              {' '}
              · {record.original_filename}{' '}
              {statusMeta ? (
                <span
                  className={`ml-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
              ) : null}
            </>
          ) : null}
        </p>
      </div>

      <ImportStepper current={step} maxReachable={maxReachableStep(record)} onSelect={selectStep} />

      {renderStep()}
    </div>
  )
}
