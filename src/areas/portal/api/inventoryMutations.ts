import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { InventoryItem, InventoryItemPayload } from '@/areas/portal/model/inventory/types'
import type {
  StockAdjustmentPayload,
  StockAdjustmentResult,
} from '@/areas/portal/model/inventory/stock'

function inventoryListKey(organizationId: string, branchId: string) {
  return queryKeys.inventoryPrefix(organizationId, branchId)
}

function applyAdjustmentResultToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  organizationId: string,
  branchId: string,
  itemId: string,
  result: StockAdjustmentResult,
) {
  queryClient.setQueryData(queryKeys.inventoryItem(organizationId, branchId, itemId), result.item)
}

function priceToNumber(value: string | null | undefined): number | null | undefined {
  if (value === undefined) {
    return undefined
  }

  if (value === null || value === '') {
    return null
  }

  return Number(value)
}

export function useCreateInventoryItem(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: InventoryItemPayload) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory',
        {
          params: { path: { organization: organizationId, branch: branchId } },
          body: {
            local_name: payload.local_name ?? '',
            sku: payload.sku ?? null,
            unit: payload.unit ?? 'unit',
            quantity: payload.quantity ?? 0,
            price: priceToNumber(payload.price) ?? null,
            low_stock_threshold: payload.low_stock_threshold ?? null,
            availability_mode: payload.availability_mode,
            manual_status: payload.manual_status ?? null,
            medicine_id: payload.medicine_id ?? null,
            product_id: payload.product_id ?? null,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as InventoryItem
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: inventoryListKey(organizationId, branchId),
      })
    },
  })
}

export function useUpdateInventoryItem(organizationId: string, branchId: string, itemId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: InventoryItemPayload) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
          },
          body: {
            local_name: payload.local_name,
            sku: payload.sku,
            unit: payload.unit,
            price: priceToNumber(payload.price),
            low_stock_threshold: payload.low_stock_threshold,
            availability_mode: payload.availability_mode,
            manual_status: payload.manual_status,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as InventoryItem
    },
    onSuccess: async (item) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: inventoryListKey(organizationId, branchId),
        }),
        queryClient.setQueryData(queryKeys.inventoryItem(organizationId, branchId, itemId), item),
      ])
    },
  })
}

export function useMatchInventoryItem(organizationId: string, branchId: string, itemId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: { medicine_id: string; product_id?: string | null }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PUT(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}/match',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
          },
          body: payload,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as InventoryItem
    },
    onSuccess: async (item) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: inventoryListKey(organizationId, branchId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.inventoryItem(organizationId, branchId, itemId),
        }),
        queryClient.setQueryData(queryKeys.inventoryItem(organizationId, branchId, itemId), item),
      ])
    },
  })
}

export function useBulkPublish(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ itemIds, published }: { itemIds: string[]; published: boolean }) => {
      await ensureCsrfCookie()
      const path = published
        ? '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/bulk-publish'
        : '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/bulk-unpublish'

      const { data, error, response } = await api.POST(path, {
        params: { path: { organization: organizationId, branch: branchId } },
        body: { item_ids: itemIds },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as InventoryItem[]
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: inventoryListKey(organizationId, branchId),
      })
    },
  })
}

export function useAdjustStock(organizationId: string, branchId: string, itemId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      payload,
      idempotencyKey,
    }: {
      payload: StockAdjustmentPayload
      idempotencyKey: string
    }): Promise<StockAdjustmentResult> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}/adjustments',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
          },
          body: payload,
          headers: { 'Idempotency-Key': idempotencyKey },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as StockAdjustmentResult
    },
    onSuccess: async (result) => {
      applyAdjustmentResultToCache(queryClient, organizationId, branchId, itemId, result)

      // Server-confirmed only: no optimistic quantity update. Invalidating the
      // branch inventory prefix refreshes lists, needs-update buckets, item
      // movements, and the item detail query from the API.
      await queryClient.invalidateQueries({
        queryKey: inventoryListKey(organizationId, branchId),
      })
    },
  })
}

export function useConfirmStock(organizationId: string, branchId: string, itemId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<StockAdjustmentResult> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}/confirm-stock',
        {
          params: {
            path: { organization: organizationId, branch: branchId, item: itemId },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as StockAdjustmentResult
    },
    onSuccess: async (result) => {
      applyAdjustmentResultToCache(queryClient, organizationId, branchId, itemId, result)

      await queryClient.invalidateQueries({
        queryKey: inventoryListKey(organizationId, branchId),
      })
    },
  })
}

export function useDeleteInventoryItem(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (itemId: string) => {
      await ensureCsrfCookie()
      const { error, response } = await api.DELETE(
        '/v1/tenant/organizations/{organization}/branches/{branch}/inventory/{item}',
        {
          params: { path: { organization: organizationId, branch: branchId, item: itemId } },
        },
      )

      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: async (_data, itemId) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: inventoryListKey(organizationId, branchId),
        }),
        queryClient.removeQueries({
          queryKey: queryKeys.inventoryItem(organizationId, branchId, itemId),
        }),
      ])
    },
  })
}
