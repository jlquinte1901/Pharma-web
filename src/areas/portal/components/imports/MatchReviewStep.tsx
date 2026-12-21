import { useEffect, useId, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useCatalogMedicines } from '@/areas/portal/api/inventoryQueries'
import { useMatchImportRow } from '@/areas/portal/api/importMutations'
import { useImportRows } from '@/areas/portal/api/importQueries'
import {
  MATCH_STATUS_META,
  needsReview,
  normalizedText,
} from '@/areas/portal/model/imports/helpers'
import type { ImportRecord, ImportRow } from '@/areas/portal/model/imports/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'

const PAGE_SIZE = 5

function MatchRowCard({
  organizationId,
  row,
  confirming,
  onConfirm,
  onSkip,
}: {
  organizationId: string
  row: ImportRow
  confirming: boolean
  onConfirm: (row: ImportRow, medicineId: string) => void
  onSkip: (row: ImportRow) => void
}) {
  const fieldId = useId()
  const [query, setQuery] = useState('')
  const catalog = useCatalogMedicines(organizationId, query)
  const candidates = (row.match_candidates ?? []).filter(
    (candidate): candidate is { medicine_id: string; label?: string } =>
      typeof candidate.medicine_id === 'string' && candidate.medicine_id.length > 0,
  )
  const localName = normalizedText(row, 'local_name')
  const catalogResults = catalog.data?.data ?? []

  return (
    <li
      id={`match-row-${row.id}`}
      data-testid={`match-row-${row.id}`}
      className="space-y-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            Row {row.row_number}: {localName}
          </p>
          <p className="text-xs text-muted-foreground">
            {normalizedText(row, 'strength')} · {normalizedText(row, 'dosage_form')} · qty{' '}
            {normalizedText(row, 'quantity')} {normalizedText(row, 'unit')}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            File value:{' '}
            {Object.values(row.raw_data)[0] !== undefined
              ? String(Object.values(row.raw_data)[0])
              : '—'}
          </p>
        </div>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium',
            MATCH_STATUS_META[row.match_status].className,
          )}
        >
          {MATCH_STATUS_META[row.match_status].label}
        </span>
      </div>

      {candidates.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">
            Suggestions — choose one to confirm (nothing is auto-confirmed):
          </p>
          <div className="flex flex-wrap gap-2">
            {candidates.map((candidate) => (
              <Button
                key={`${row.id}-${candidate.medicine_id}`}
                type="button"
                size="sm"
                variant="outline"
                disabled={confirming}
                onClick={() => onConfirm(row, candidate.medicine_id)}
              >
                Use suggestion: {candidate.label ?? candidate.medicine_id}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          No suggested match. Search the catalog below, or leave this row unmatched.
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor={`${fieldId}-search`} className="text-xs font-medium text-muted-foreground">
          Search the catalog for row {row.row_number}
        </label>
        <div className="flex gap-2">
          <Input
            id={`${fieldId}-search`}
            placeholder="e.g. Paracetamol 500 mg tablet"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.trim().length < 2 || catalog.isFetching}
            onClick={() => void catalog.refetch()}
          >
            <Search aria-hidden="true" />
            Search
          </Button>
        </div>

        {query.trim().length >= 2 && catalog.isSuccess ? (
          catalogResults.length > 0 ? (
            <ul
              aria-label={`Catalog results for row ${row.row_number}`}
              className="space-y-1 rounded-lg border bg-background p-1"
            >
              {catalogResults.map((medicine) => (
                <li
                  key={medicine.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md px-2 py-1.5"
                >
                  <span className="text-xs">
                    <span className="font-medium">{medicine.label}</span> · {medicine.generic_name}{' '}
                    · {medicine.strength || 'strength n/a'} · {medicine.dosage_form}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={confirming}
                    onClick={() => onConfirm(row, medicine.id)}
                  >
                    Match to {medicine.label}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              No catalog medicines match “{query.trim()}”.
            </p>
          )
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">
          Leaving a row unmatched loads it without a catalog link; it will not be publishable.
        </p>
        <Button type="button" size="sm" variant="ghost" onClick={() => onSkip(row)}>
          Skip for now
        </Button>
      </div>
    </li>
  )
}

type MatchReviewStepProps = {
  organizationId: string
  branchId: string
  record: ImportRecord
  onBack: () => void
  onContinue: () => void
}

export function MatchReviewStep({
  organizationId,
  branchId,
  record,
  onBack,
  onContinue,
}: MatchReviewStepProps) {
  const headingId = useId()
  const match = useMatchImportRow(organizationId, branchId, record.id)
  const suggested = useImportRows(organizationId, branchId, record.id, {
    match_status: 'suggested',
    page: 1,
    per_page: 100,
  })
  const unmatched = useImportRows(organizationId, branchId, record.id, {
    match_status: 'unmatched',
    page: 1,
    per_page: 100,
  })
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const pendingRows = useMemo(() => {
    const rows = [...(suggested.data?.data ?? []), ...(unmatched.data?.data ?? [])]
      .filter((row) => needsReview(row) && !skipped.has(row.id))
      .sort((left, right) => left.row_number - right.row_number)

    return rows
  }, [suggested.data, unmatched.data, skipped])

  const totalPages = Math.max(1, Math.ceil(pendingRows.length / PAGE_SIZE))

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const pagedRows = pendingRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const isPending = suggested.isPending || unmatched.isPending
  const hasError = (suggested.isError || unmatched.isError) && !suggested.data && !unmatched.data
  const error = toApiError(suggested.error ?? unmatched.error)

  async function confirmRow(row: ImportRow, medicineId: string) {
    setActionError(null)
    setNotice(null)
    setConfirmingId(row.id)

    try {
      const updated = await match.mutateAsync({ rowId: row.id, medicineId })
      setNotice(
        `Row ${row.row_number} matched to ${
          updated.medicine
            ? `${updated.medicine.generic_name} ${updated.medicine.dosage_form}`
            : 'the selected medicine'
        }.`,
      )
    } catch (caught) {
      setActionError(apiErrorMessage(caught, 'Could not save this match.'))
    } finally {
      setConfirmingId(null)
    }
  }

  function skipRow(row: ImportRow) {
    setSkipped((current) => new Set(current).add(row.id))
    setNotice(
      `Row ${row.row_number} skipped for now — it stays unmatched and will not be published.`,
    )
  }

  return (
    <section aria-labelledby={headingId} className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <h2 id={headingId} className="text-base font-semibold">
          Match review
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Confirm suggested catalog matches, search the catalog yourself, or skip/leave rows
          unmatched. Suggestions are never confirmed automatically.
        </p>
        <p className="mt-2 text-sm font-medium">
          {isPending
            ? 'Loading rows that need review…'
            : `${pendingRows.length} ${pendingRows.length === 1 ? 'row needs' : 'rows need'} review · ${skipped.size} skipped for now`}
        </p>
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

      {hasError ? (
        <ErrorState
          title="We could not load rows for match review"
          message={error.message}
          requestId={error.requestId}
          onRetry={() => {
            void suggested.refetch()
            void unmatched.refetch()
          }}
        />
      ) : isPending ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading match review rows…</span>
          {[0, 1].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-28 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
      ) : pendingRows.length === 0 ? (
        <EmptyState
          title="Nothing left to review"
          description="Every remaining row is matched, skipped, or not applicable. You can continue to approve and load the import."
        />
      ) : (
        <>
          <ul className="space-y-3" aria-label="Rows needing match review">
            {pagedRows.map((row) => (
              <MatchRowCard
                key={row.id}
                organizationId={organizationId}
                row={row}
                confirming={confirmingId === row.id}
                onConfirm={(target, medicineId) => void confirmRow(target, medicineId)}
                onSkip={skipRow}
              />
            ))}
          </ul>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-2 text-xs">
              <p className="text-muted-foreground">
                Page {page} of {totalPages} · {pendingRows.length} rows
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Back to preview
        </Button>
        <Button type="button" onClick={onContinue}>
          Continue to approve
        </Button>
      </div>
    </section>
  )
}
