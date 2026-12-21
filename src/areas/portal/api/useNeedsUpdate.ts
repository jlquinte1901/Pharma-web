import { useQueries } from '@tanstack/react-query'
import { inventoryListQuery } from '@/areas/portal/api/inventoryQueries'
import type { Branch } from '@/areas/portal/model/branch/types'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import { sortByStaleness } from '@/areas/portal/model/dashboard/staleness'
import type { Paginated } from '@/shared/api/types'
import { toApiError } from '@/shared/api/errors'

export const NEEDS_UPDATE_PER_BUCKET = 100

export type NeedsUpdateRow = {
  item: InventoryItem
  branch: Branch
}

const STALE_BUCKETS = ['overdue', 'unknown'] as const

/**
 * Loads items whose freshness is overdue or unknown for every visible branch,
 * then merges and sorts them by staleness. Only the two stale freshness buckets
 * are requested, so fresh items are never downloaded for the dashboard.
 */
export function useNeedsUpdate(organizationId: string, branches: Branch[]) {
  const requests = branches.flatMap((branch) =>
    STALE_BUCKETS.map((freshness) => ({
      branch,
      params: {
        freshness,
        sort: 'last_stock_confirmed_at' as const,
        page: 1,
        per_page: NEEDS_UPDATE_PER_BUCKET,
      },
    })),
  )

  const queries = useQueries({
    queries: requests.map(({ branch, params }) => ({
      ...inventoryListQuery(organizationId, branch.id, params),
      staleTime: 15_000,
      enabled: Boolean(organizationId),
    })),
  })

  const rows: NeedsUpdateRow[] = []
  let truncated = false

  queries.forEach((query, index) => {
    const request = requests[index]
    const data = query.data as Paginated<InventoryItem> | undefined

    if (!request || !data) {
      return
    }

    if (data.meta.total > data.data.length) {
      truncated = true
    }

    for (const item of data.data) {
      rows.push({ item, branch: request.branch })
    }
  })

  const sorted = sortByStaleness(rows)
  const failedQuery = queries.find((query) => query.isError)

  return {
    rows: sorted,
    neverConfirmedCount: sorted.filter((row) => !row.item.last_stock_confirmed_at).length,
    staleConfirmedCount: sorted.filter((row) => Boolean(row.item.last_stock_confirmed_at)).length,
    truncated,
    isPending: requests.length > 0 && queries.some((query) => query.isPending),
    isFetching: queries.some((query) => query.isFetching),
    isError: Boolean(failedQuery),
    error: failedQuery ? toApiError(failedQuery.error) : null,
    refetch: () => Promise.all(queries.map((query) => query.refetch())),
  }
}
