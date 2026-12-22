import { useState } from 'react'
import {
  useAdminMedicines,
  useAdminResolveSuggestion,
  useAdminSuggestions,
} from '@/areas/admin/api/adminApi'
import { AdminPagination } from '@/areas/admin/components/AdminPagination'
import {
  formatAdminDate,
  suggestionField,
  type AdminMedicine,
  type AdminSuggestion,
} from '@/areas/admin/model/types'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'

const PAGE_SIZE = 10
const STATUSES = ['pending', 'approved', 'rejected', 'merged'] as const

function SuggestionCard({
  suggestion,
  busy,
  onResolve,
}: {
  suggestion: AdminSuggestion
  busy: boolean
  onResolve: (id: string, action: 'approve' | 'reject' | 'merge', medicine?: AdminMedicine) => void
}) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<AdminMedicine | null>(null)
  const search = useAdminMedicines(
    { search: query.trim() || undefined, page: 1, per_page: 5 },
    query.trim().length >= 2,
  )
  const pending = suggestion.status === 'pending'

  return (
    <li className="space-y-4 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {suggestionField(suggestion, 'proposed_name')} ·{' '}
            {suggestionField(suggestion, 'strength')} · {suggestionField(suggestion, 'dosage_form')}
          </p>
          <p className="text-xs text-muted-foreground">
            {suggestion.organization?.name ?? 'Unknown organization'} · submitted by{' '}
            {suggestion.submitted_by?.name ?? '—'} · {formatAdminDate(suggestion.created_at)}
          </p>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium capitalize">
          {suggestion.status}
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-xs">
          <p className="font-semibold tracking-wide text-muted-foreground uppercase">Proposed</p>
          <p>Name: {suggestionField(suggestion, 'proposed_name')}</p>
          <p>Strength: {suggestionField(suggestion, 'strength')}</p>
          <p>Form: {suggestionField(suggestion, 'dosage_form')}</p>
          <p>Brand: {suggestionField(suggestion, 'brand')}</p>
          <p>Notes: {suggestionField(suggestion, 'notes')}</p>
        </div>
        <div className="space-y-1 rounded-lg border bg-background p-3 text-xs">
          <p className="font-semibold tracking-wide text-muted-foreground uppercase">
            Catalog comparison
          </p>
          {selected ? (
            <>
              <p>Name: {selected.generic_name}</p>
              <p>Strength: {selected.strength}</p>
              <p>Form: {selected.dosage_form}</p>
              <p>Label: {selected.label}</p>
            </>
          ) : suggestion.resolved_to_medicine ? (
            <p>Resolved to: {suggestion.resolved_to_medicine.label}</p>
          ) : (
            <p className="text-muted-foreground">
              Search the catalog to compare before merging, or approve to create a new medicine.
            </p>
          )}
        </div>
      </div>

      {pending ? (
        <div className="space-y-2">
          <Input
            aria-label={`Search catalog to compare for ${suggestionField(suggestion, 'proposed_name')}`}
            placeholder="Search existing catalog medicines to compare / merge"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(null)
            }}
          />
          {query.trim().length >= 2 && search.data ? (
            search.data.data.length > 0 ? (
              <ul
                aria-label="Catalog comparison results"
                className="space-y-1 rounded-lg border bg-background p-1"
              >
                {search.data.data.map((medicine) => (
                  <li
                    key={medicine.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 text-xs"
                  >
                    <span>
                      {medicine.label} · {medicine.generic_name} · {medicine.dosage_form}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant={selected?.id === medicine.id ? 'default' : 'outline'}
                      onClick={() => setSelected(medicine)}
                    >
                      {selected?.id === medicine.id ? 'Selected' : 'Compare'}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No catalog medicine matches “{query.trim()}”.
              </p>
            )
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => onResolve(suggestion.id, 'approve')}
            >
              Approve (create new medicine)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || !selected}
              title={!selected ? 'Select a catalog medicine to compare first.' : undefined}
              onClick={() => selected && onResolve(suggestion.id, 'merge', selected)}
            >
              Merge into selected medicine
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onResolve(suggestion.id, 'reject')}
            >
              Reject
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

export function AdminSuggestionsPage() {
  const [statusFilter, setStatusFilter] = useState<(typeof STATUSES)[number] | ''>('pending')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const suggestions = useAdminSuggestions({
    status: statusFilter || undefined,
    page,
    per_page: PAGE_SIZE,
  })
  const resolve = useAdminResolveSuggestion()

  async function handleResolve(
    id: string,
    action: 'approve' | 'reject' | 'merge',
    medicine?: AdminMedicine,
  ) {
    setError(null)
    setNotice(null)
    try {
      await resolve.mutateAsync({ id, action, medicineId: medicine?.id })
      setNotice(
        action === 'merge'
          ? `Suggestion merged into ${medicine?.label ?? 'the selected medicine'}.`
          : action === 'approve'
            ? 'Suggestion approved and a new catalog medicine was created.'
            : 'Suggestion rejected.',
      )
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not resolve the suggestion.'))
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Catalog suggestions queue</h1>
        <p className="text-sm text-muted-foreground">
          Review pharmacy-submitted medicines. Compare proposed details side-by-side with existing
          catalog entries before approving, merging, or rejecting.
        </p>
      </div>

      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="flex items-center gap-2">
        <label htmlFor="suggestion-admin-status" className="text-xs text-muted-foreground">
          Status
        </label>
        <select
          id="suggestion-admin-status"
          className="h-8 rounded-lg border bg-background px-2 text-xs"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value as (typeof STATUSES)[number] | '')
            setPage(1)
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {suggestions.isError && !suggestions.data ? (
        <ErrorState
          title="We could not load catalog suggestions"
          message={toApiError(suggestions.error).message}
          onRetry={() => void suggestions.refetch()}
        />
      ) : suggestions.isPending ? (
        <p className="text-sm text-muted-foreground">Loading suggestions…</p>
      ) : (suggestions.data?.data.length ?? 0) === 0 ? (
        <EmptyState
          title="Nothing in this queue"
          description="No catalog suggestions match this status filter."
        />
      ) : (
        <>
          <ul aria-label="Catalog suggestion queue" className="space-y-3">
            {suggestions.data?.data.map((suggestion) => (
              <SuggestionCard
                key={suggestion.id}
                suggestion={suggestion}
                busy={resolve.isPending}
                onResolve={(id, action, medicine) => void handleResolve(id, action, medicine)}
              />
            ))}
          </ul>
          {suggestions.data ? (
            <AdminPagination
              page={suggestions.data.meta.current_page}
              lastPage={suggestions.data.meta.last_page}
              total={suggestions.data.meta.total}
              label="suggestions"
              onPageChange={setPage}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
