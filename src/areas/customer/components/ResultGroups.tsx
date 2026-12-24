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
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.tier} aria-labelledby={`tier-heading-${group.tier}`}>
          <div className="mb-2 flex items-start justify-between gap-3 px-0.5">
            <div className="min-w-0">
              <h3
                id={`tier-heading-${group.tier}`}
                className="text-[13px] font-semibold tracking-[-0.01em] text-slate-800"
              >
                {group.meta.label}
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                {group.meta.description}
              </p>
            </div>
            <span className="mt-0.5 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {group.items.length} {group.items.length === 1 ? 'pharmacy' : 'pharmacies'}
            </span>
          </div>
          <div className="grid gap-2.5">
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
