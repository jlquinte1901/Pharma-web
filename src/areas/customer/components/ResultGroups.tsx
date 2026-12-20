import { ResultCard } from '@/areas/customer/components/ResultCard'
import { groupByRankTier } from '@/areas/customer/model/discovery/format'
import type { SearchResult } from '@/areas/customer/model/discovery/types'

type ResultGroupsProps = {
  results: SearchResult[]
  selectedBranchId: string | null
  onSelect: (branchId: string) => void
  detailPath: (result: SearchResult) => string
}

export function ResultGroups({
  results,
  selectedBranchId,
  onSelect,
  detailPath,
}: ResultGroupsProps) {
  const groups = groupByRankTier(results)

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.tier} aria-labelledby={`tier-heading-${group.tier}`}>
          <div className="mb-2 flex items-start justify-between gap-3 border-b pb-1.5">
            <div>
              <h3 id={`tier-heading-${group.tier}`} className="text-sm font-semibold">
                {group.meta.label}
              </h3>
              <p className="text-xs text-muted-foreground">{group.meta.description}</p>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground">
              {group.items.length} {group.items.length === 1 ? 'pharmacy' : 'pharmacies'}
            </span>
          </div>
          <div className="grid gap-3">
            {group.items.map((result) => (
              <ResultCard
                key={result.branch.id}
                result={result}
                detailTo={detailPath(result)}
                selected={selectedBranchId === result.branch.id}
                onSelect={() => onSelect(result.branch.id)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
