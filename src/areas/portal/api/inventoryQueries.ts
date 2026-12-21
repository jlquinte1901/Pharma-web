import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Paginated } from '@/shared/api/types'
import type {
  CatalogMedicine,
  InventoryItem,
  InventoryListQuery,
  MedicineMatchCandidate,
} from '@/areas/portal/model/inventory/types'
import type { StockMovement } from '@/areas/portal/model/inventory/stock'

export async function fetchInventoryList(
  organizationId: string,
  branchId: string,
  params: InventoryListQuery,
): Promise<Paginated<InventoryItem>> {
  const { data, error, response } = await api.GET(
    '/v1/tenant/organizations/{organization}/branches/{branch}/inventory',
    {
      params: {
        path: { organization: organizationId, branch: branchId },
        query: {
          search: params.search || undefined,
          match_status: params.match_status,
          low_stock:
            params.low_stock === undefined ? undefined : params.low_stock ? 'true' : 'false',
          published:
            params.published === undefined ? undefined : params.published ? 'true' : 'false',
          freshness: params.freshness,
          sort: params.sort,
          page: params.page,
          per_page: params.per_page,
        },
      },
    },
  )

  if (error || !data) {
    throw toApiError(error, response)
  }

  return data as unknown as Paginated<InventoryItem>
}

export function inventoryListQuery(
  organizationId: string,
  branchId: string,
  params: InventoryListQuery,
) {
  return {
    queryKey: queryKeys.inventoryList(organizationId, branchId, params),
    queryFn: () => fetchInventoryList(organizationId, branchId, params),
  }
}

export function useInventoryList(
  organizationId: string,
  branchId: string,
  params: InventoryListQuery,
) {
  return useQuery({
    ...inventoryListQuery(organizationId, branchId, params),
    placeholderData: (previous) => previous,
  })
}

export function useInventoryItem(
  organizationId: string,
  branchId: string,
  itemId: string | undefined,
) {
  return useQuery({
    queryKey: queryKeys.inventoryItem(organizationId, branchId, itemId ?? 'none'),
    enabled: Boolean(itemId),
    queryFn: async (): Promise<InventoryItem> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}',
        {
          params: {
            path: {
              organization: organizationId,
              branch: branchId,
              item: itemId as string,
            },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as InventoryItem
    },
  })
}

export function useInventoryMovements(
  organizationId: string,
  branchId: string,
  itemId: string,
  params: { page?: number; per_page?: number } = {},
) {
  const normalized = { page: params.page ?? 1, per_page: params.per_page ?? 100 }

  return useQuery({
    queryKey: queryKeys.inventoryMovements(organizationId, branchId, itemId, normalized),
    enabled: Boolean(organizationId && branchId && itemId),
    queryFn: async (): Promise<Paginated<StockMovement>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}/movements',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
            query: normalized,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<StockMovement>
    },
  })
}

export function useMatchCandidates(
  organizationId: string,
  branchId: string,
  itemId: string,
  query: string,
) {
  return useQuery({
    queryKey: queryKeys.matchCandidates(organizationId, branchId, itemId, query),
    enabled: query.trim().length >= 2,
    queryFn: async (): Promise<MedicineMatchCandidate[]> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}/match-candidates',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
            query: { q: query, limit: 10 },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as MedicineMatchCandidate[]
    },
  })
}

export function useCatalogMedicines(organizationId: string, query: string) {
  return useQuery({
    queryKey: queryKeys.catalogMedicines(organizationId, query),
    enabled: query.trim().length >= 2,
    queryFn: async (): Promise<Paginated<CatalogMedicine>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/catalog/medicines',
        {
          params: {
            path: { organization: organizationId },
            query: { q: query, per_page: 10 },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<CatalogMedicine>
    },
  })
}
