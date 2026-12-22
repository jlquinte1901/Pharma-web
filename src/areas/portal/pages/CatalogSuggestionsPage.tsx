import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import { useSubmitCatalogSuggestion } from '@/areas/portal/api/reportMutations'
import { useCatalogSuggestions } from '@/areas/portal/api/reportQueries'
import { Pagination } from '@/areas/portal/components/Pagination'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import { buildSuggestionsCsv } from '@/areas/portal/model/reports/export'
import {
  SUGGESTION_STATUS_META,
  suggestionText,
  type CatalogSuggestionStatus,
} from '@/areas/portal/model/reports/types'
import { apiErrorMessage, apiFieldErrors, toApiError } from '@/shared/api/errors'
import { downloadCsv } from '@/shared/lib/csv'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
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

export function CatalogSuggestionsPage() {
  const { organizationId = '' } = useParams()
  const me = useMe()
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const isOwner = membership?.role === 'owner'
  const submit = useSubmitCatalogSuggestion(organizationId)

  const [statusFilter, setStatusFilter] = useState<'' | CatalogSuggestionStatus>('')
  const [page, setPage] = useState(1)
  const [proposedName, setProposedName] = useState('')
  const [strength, setStrength] = useState('')
  const [dosageForm, setDosageForm] = useState('')
  const [brand, setBrand] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  const suggestions = useCatalogSuggestions(
    organizationId,
    { status: statusFilter || undefined, page, per_page: PAGE_SIZE },
    isOwner,
  )

  if (!me.data) {
    return null
  }

  if (!isOwner) {
    return (
      <PortalForbidden description="Catalog suggestions are available to pharmacy owners only." />
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setFieldErrors({})
    setNotice(null)

    if (proposedName.trim() === '' || strength.trim() === '' || dosageForm.trim() === '') {
      setFormError('Medicine name, strength, and dosage form are required.')
      return
    }

    try {
      const created = await submit.mutateAsync({
        proposed_name: proposedName.trim(),
        strength: strength.trim(),
        dosage_form: dosageForm.trim(),
        brand: brand.trim() || null,
        notes: notes.trim() || null,
      })
      setProposedName('')
      setStrength('')
      setDosageForm('')
      setBrand('')
      setNotes('')
      setNotice(
        `Suggestion for “${String(created.proposed_data.proposed_name ?? 'medicine')}” submitted. An admin will review it.`,
      )
    } catch (caught) {
      setFormError(apiErrorMessage(caught, 'Could not submit the suggestion.'))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  function exportSuggestions() {
    downloadCsv('catalog-suggestions.csv', buildSuggestionsCsv(suggestions.data?.data ?? []))
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          {membership?.organization.name} · Catalog
        </p>
        <h1 className="text-2xl font-semibold">Catalog suggestions</h1>
        <p className="text-sm text-muted-foreground">
          Suggest a missing medicine for the shared catalog and track the review status. Platform
          admins approve or reject suggestions.
        </p>
      </div>

      <form
        className="space-y-4 rounded-xl border bg-card p-4"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <h2 className="text-base font-semibold">Suggest a medicine</h2>

        {formError ? (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        ) : null}
        {notice ? (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="suggestion-name">Medicine / generic name</Label>
            <Input
              id="suggestion-name"
              placeholder="e.g. Paracetamol"
              value={proposedName}
              disabled={submit.isPending}
              onChange={(event) => setProposedName(event.target.value)}
            />
            {fieldErrors.proposed_name ? (
              <p className="text-xs text-destructive">{fieldErrors.proposed_name}</p>
            ) : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="suggestion-strength">Strength</Label>
            <Input
              id="suggestion-strength"
              placeholder="e.g. 500 mg"
              value={strength}
              disabled={submit.isPending}
              onChange={(event) => setStrength(event.target.value)}
            />
            {fieldErrors.strength ? (
              <p className="text-xs text-destructive">{fieldErrors.strength}</p>
            ) : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="suggestion-form">Dosage form</Label>
            <Input
              id="suggestion-form"
              placeholder="e.g. tablet, capsule, syrup"
              value={dosageForm}
              disabled={submit.isPending}
              onChange={(event) => setDosageForm(event.target.value)}
            />
            {fieldErrors.dosage_form ? (
              <p className="text-xs text-destructive">{fieldErrors.dosage_form}</p>
            ) : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="suggestion-brand">Brand (optional)</Label>
            <Input
              id="suggestion-brand"
              value={brand}
              disabled={submit.isPending}
              onChange={(event) => setBrand(event.target.value)}
            />
            {fieldErrors.brand ? (
              <p className="text-xs text-destructive">{fieldErrors.brand}</p>
            ) : null}
          </div>
          <div className="space-y-1 md:col-span-2">
            <Label htmlFor="suggestion-notes">Notes (optional)</Label>
            <textarea
              id="suggestion-notes"
              rows={3}
              maxLength={1000}
              className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              placeholder="Why should this medicine be added to the catalog?"
              value={notes}
              disabled={submit.isPending}
              onChange={(event) => setNotes(event.target.value)}
            />
            {fieldErrors.notes ? (
              <p className="text-xs text-destructive">{fieldErrors.notes}</p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={submit.isPending}>
            {submit.isPending ? 'Submitting…' : 'Submit suggestion'}
          </Button>
        </div>
      </form>

      <section aria-labelledby="suggestion-status-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="suggestion-status-heading" className="text-lg font-semibold">
              Submitted suggestions
            </h2>
            <p className="text-xs text-muted-foreground">
              Status updates when a platform admin approves, merges, or rejects a suggestion.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <label htmlFor="suggestion-status-filter" className="text-xs text-muted-foreground">
                Status
              </label>
              <select
                id="suggestion-status-filter"
                className="h-8 rounded-lg border bg-background px-2 text-xs"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as '' | CatalogSuggestionStatus)
                  setPage(1)
                }}
              >
                <option value="">All statuses</option>
                <option value="pending">Pending review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="merged">Merged</option>
              </select>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={(suggestions.data?.data.length ?? 0) === 0}
              onClick={exportSuggestions}
            >
              <Download aria-hidden="true" />
              Export suggestions CSV
            </Button>
          </div>
        </div>

        {suggestions.isError && !suggestions.data ? (
          (() => {
            const error = toApiError(suggestions.error)

            return (
              <ErrorState
                title="We could not load catalog suggestions"
                message={error.message}
                requestId={error.requestId}
                onRetry={() => void suggestions.refetch()}
              />
            )
          })()
        ) : suggestions.isPending ? (
          <p className="text-sm text-muted-foreground">Loading suggestions…</p>
        ) : (suggestions.data?.data.length ?? 0) === 0 ? (
          <EmptyState
            title="No suggestions yet"
            description="Use the form above to suggest a medicine that is missing from the catalog."
          />
        ) : (
          <>
            <ul aria-label="Catalog suggestions" className="space-y-3">
              {suggestions.data?.data.map((suggestion) => {
                const meta = SUGGESTION_STATUS_META[suggestion.status]

                return (
                  <li key={suggestion.id} className="space-y-2 rounded-xl border bg-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">
                          {suggestionText(suggestion, 'proposed_name')} ·{' '}
                          {suggestionText(suggestion, 'strength')} ·{' '}
                          {suggestionText(suggestion, 'dosage_form')}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {suggestionText(suggestion, 'brand', 'No brand')} · submitted by{' '}
                          {suggestion.submitted_by?.name ?? '—'} ·{' '}
                          {formatWhen(suggestion.created_at)}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    {suggestionText(suggestion, 'notes', '') !== '' ? (
                      <p className="text-xs text-muted-foreground">
                        Notes: {suggestionText(suggestion, 'notes', '')}
                      </p>
                    ) : null}
                    {suggestion.resolved_to_medicine ? (
                      <p className="text-xs text-muted-foreground">
                        Catalog medicine: {suggestion.resolved_to_medicine.label}
                      </p>
                    ) : null}
                  </li>
                )
              })}
            </ul>
            {suggestions.data ? (
              <Pagination
                page={suggestions.data.meta.current_page}
                lastPage={suggestions.data.meta.last_page}
                total={suggestions.data.meta.total}
                label="suggestions"
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </section>
    </div>
  )
}
