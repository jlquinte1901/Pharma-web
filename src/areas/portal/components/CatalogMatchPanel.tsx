import { useState } from 'react'
import { Search } from 'lucide-react'
import { useMatchCandidates } from '@/areas/portal/api/inventoryQueries'
import { useMatchInventoryItem } from '@/areas/portal/api/inventoryMutations'
import { matchWarnings } from '@/areas/portal/model/inventory/matching'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import { apiErrorMessage } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function CatalogMatchPanel({
  organizationId,
  branchId,
  item,
}: {
  organizationId: string
  branchId: string
  item: InventoryItem
}) {
  const [query, setQuery] = useState(item.local_name)
  const candidates = useMatchCandidates(organizationId, branchId, item.id, query)
  const match = useMatchInventoryItem(organizationId, branchId, item.id)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function confirmCandidate(candidateId: string, label: string) {
    setError(null)
    setSuccess(null)

    try {
      await match.mutateAsync({ medicine_id: candidateId, product_id: null })
      setSuccess(`Matched to ${label}.`)
    } catch (caught) {
      setError(apiErrorMessage(caught))
    }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <div>
        <p className="text-sm font-medium">Catalog matching</p>
        <p className="text-xs text-muted-foreground">
          Results are suggestions. Confirm only when the generic name, strength, and dosage form
          match your item.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <Label htmlFor="match-query">Search catalog</Label>
          <Input
            id="match-query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Generic name, brand, or strength"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => void candidates.refetch()}
          disabled={query.trim().length < 2 || candidates.isFetching}
        >
          <Search aria-hidden="true" />
          Search
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {success ? (
        <Alert>
          <AlertDescription>{success}</AlertDescription>
        </Alert>
      ) : null}

      {candidates.isPending && query.trim().length >= 2 ? (
        <p className="text-sm text-muted-foreground">Searching catalog…</p>
      ) : null}

      {candidates.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{apiErrorMessage(candidates.error)}</AlertDescription>
        </Alert>
      ) : null}

      {candidates.data && candidates.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No catalog suggestions. Keep the item unmatched for now or submit a catalog suggestion.
        </p>
      ) : null}

      <div className="space-y-2">
        {candidates.data?.map((candidate) => {
          const warnings = matchWarnings(item.local_name, candidate)
          const alreadyMatched = item.medicine?.id === candidate.medicine_id

          return (
            <div
              key={candidate.medicine_id}
              className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium">{candidate.label}</p>
                <p className="text-xs text-muted-foreground">
                  {candidate.generic_name} · {candidate.strength || 'strength not listed'} ·{' '}
                  {candidate.dosage_form}
                  {candidate.brands.length > 0 ? ` · ${candidate.brands.join(', ')}` : ''}
                </p>
                {warnings.length > 0 ? (
                  <div className="space-y-1">
                    {warnings.map((warning) => (
                      <p key={warning} className="text-xs font-medium text-status-low">
                        ⚠ {warning}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Suggestion only — confirm this is the correct medicine.
                  </p>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                variant={alreadyMatched ? 'outline' : 'default'}
                disabled={match.isPending || alreadyMatched}
                onClick={() => void confirmCandidate(candidate.medicine_id, candidate.label)}
              >
                {alreadyMatched ? 'Matched' : match.isPending ? 'Matching…' : 'Confirm match'}
              </Button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
