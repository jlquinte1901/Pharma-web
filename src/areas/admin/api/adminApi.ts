import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import type { Paginated } from '@/shared/api/types'
import type {
  AdminAlias,
  AdminBranch,
  AdminDataQuality,
  AdminListParams,
  AdminMedicine,
  AdminOrganization,
  AdminProduct,
  AdminSuggestion,
  AdminSummary,
  PlatformSettings,
} from '@/areas/admin/model/types'

export const adminKeys = {
  summary: ['admin', 'summary'] as const,
  quality: ['admin', 'data-quality'] as const,
  organizations: (params: unknown) => ['admin', 'organizations', params] as const,
  branches: (params: unknown) => ['admin', 'branches', params] as const,
  medicines: (params: unknown) => ['admin', 'medicines', params] as const,
  products: (params: unknown) => ['admin', 'products', params] as const,
  aliases: (params: unknown) => ['admin', 'aliases', params] as const,
  suggestions: (params: unknown) => ['admin', 'suggestions', params] as const,
  settings: ['admin', 'settings'] as const,
}

function invalidate(queryClient: ReturnType<typeof useQueryClient>, keys: string[]) {
  return Promise.all([
    ...keys.map((key) => queryClient.invalidateQueries({ queryKey: ['admin', key] })),
    queryClient.invalidateQueries({ queryKey: ['admin', 'summary'] }),
    queryClient.invalidateQueries({ queryKey: ['admin', 'data-quality'] }),
  ])
}

export function useAdminSummary(enabled = true) {
  return useQuery({
    queryKey: adminKeys.summary,
    enabled,
    queryFn: async (): Promise<AdminSummary> => {
      const { data, error, response } = await api.GET('/v1/admin/reports/summary', {})
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminSummary
    },
  })
}

export function useAdminDataQuality(enabled = true) {
  return useQuery({
    queryKey: adminKeys.quality,
    enabled,
    queryFn: async (): Promise<AdminDataQuality> => {
      const { data, error, response } = await api.GET('/v1/admin/reports/data-quality', {})
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminDataQuality
    },
  })
}

function listQuery<T>(
  path:
    | '/v1/admin/organizations'
    | '/v1/admin/branches'
    | '/v1/admin/medicines'
    | '/v1/admin/products'
    | '/v1/admin/aliases'
    | '/v1/admin/catalog-suggestions',
  params: AdminListParams,
) {
  return async (): Promise<Paginated<T>> => {
    const { data, error, response } = await api.GET(path, {
      params: {
        query: {
          search: params.search || undefined,
          status: (params.status || undefined) as never,
          page: params.page ?? 1,
          per_page: params.per_page ?? 10,
          organization_id: params.organization_id || undefined,
          verification_status: (params.verification_status || undefined) as never,
          dosage_form: params.dosage_form || undefined,
          medicine_id: params.medicine_id || undefined,
        },
      },
    })

    if (error || !data) {
      throw toApiError(error, response)
    }

    return data as unknown as Paginated<T>
  }
}

export function useAdminOrganizations(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.organizations(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminOrganization>('/v1/admin/organizations', params),
  })
}

export function useAdminBranches(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.branches(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminBranch>('/v1/admin/branches', params),
  })
}

export function useAdminMedicines(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.medicines(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminMedicine>('/v1/admin/medicines', params),
  })
}

export function useAdminProducts(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.products(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminProduct>('/v1/admin/products', params),
  })
}

export function useAdminAliases(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.aliases(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminAlias>('/v1/admin/aliases', params),
  })
}

export function useAdminSuggestions(params: AdminListParams, enabled = true) {
  return useQuery({
    queryKey: adminKeys.suggestions(params),
    enabled,
    placeholderData: keepPreviousData,
    queryFn: listQuery<AdminSuggestion>('/v1/admin/catalog-suggestions', params),
  })
}

export function usePlatformSettings(enabled = true) {
  return useQuery({
    queryKey: adminKeys.settings,
    enabled,
    queryFn: async (): Promise<PlatformSettings> => {
      const { data, error, response } = await api.GET('/v1/admin/settings', {})
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as PlatformSettings
    },
  })
}

export function useAdminOrganizationStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'active' | 'suspended' }) => {
      await ensureCsrfCookie()
      const { error, response } = await api.PATCH('/v1/admin/organizations/{organization}/status', {
        params: { path: { organization: id } },
        body: { status },
      })
      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => invalidate(queryClient, ['organizations']),
  })
}

export function useAdminBranchStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'active' | 'suspended' }) => {
      await ensureCsrfCookie()
      const { error, response } = await api.PATCH('/v1/admin/branches/{branch}/status', {
        params: { path: { branch: id } },
        body: { status },
      })
      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => invalidate(queryClient, ['branches']),
  })
}

export function useAdminVerifyBranchLocation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await ensureCsrfCookie()
      const { error, response } = await api.POST('/v1/admin/branches/{branch}/verify-location', {
        params: { path: { branch: id } },
      })
      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => invalidate(queryClient, ['branches']),
  })
}

export function useAdminCreateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      generic_name: string
      dosage_form: string
      ingredients: Array<{ name: string; value: number; unit: string }>
      is_prescription_only?: boolean | null
      status?: 'active' | 'deprecated'
    }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST('/v1/admin/medicines', { body })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminMedicine
    },
    onSuccess: () => invalidate(queryClient, ['medicines']),
  })
}

export function useAdminUpdateMedicine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: string
      body: {
        generic_name?: string
        dosage_form?: string
        is_prescription_only?: boolean | null
        status?: 'active' | 'deprecated'
      }
    }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH('/v1/admin/medicines/{medicine}', {
        params: { path: { medicine: id } },
        body,
      })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminMedicine
    },
    onSuccess: () => invalidate(queryClient, ['medicines', 'products']),
  })
}

export function useAdminCreateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      medicineId,
      body,
    }: {
      medicineId: string
      body: {
        brand_name: string
        manufacturer?: string | null
        pack_size?: number | null
        pack_unit?: string | null
        barcode?: string | null
        status?: 'active' | 'deprecated'
      }
    }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST('/v1/admin/medicines/{medicine}/products', {
        params: { path: { medicine: medicineId } },
        body,
      })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminProduct
    },
    onSuccess: () => invalidate(queryClient, ['products', 'medicines']),
  })
}

export function useAdminUpdateProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      body,
    }: {
      id: string
      body: {
        brand_name?: string
        manufacturer?: string | null
        pack_size?: number | null
        pack_unit?: string | null
        barcode?: string | null
        status?: 'active' | 'deprecated'
      }
    }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH('/v1/admin/products/{product}', {
        params: { path: { product: id } },
        body,
      })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminProduct
    },
    onSuccess: () => invalidate(queryClient, ['products', 'medicines']),
  })
}

export function useAdminReviewAlias() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'approved' | 'rejected' }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH('/v1/admin/aliases/{alias}', {
        params: { path: { alias: id } },
        body: { status },
      })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminAlias
    },
    onSuccess: () => invalidate(queryClient, ['aliases', 'medicines']),
  })
}

export function useAdminResolveSuggestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      id,
      action,
      medicineId,
    }: {
      id: string
      action: 'approve' | 'reject' | 'merge'
      medicineId?: string
    }) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/admin/catalog-suggestions/{suggestion}/resolve',
        {
          params: { path: { suggestion: id } },
          body: {
            action,
            medicine_id: action === 'merge' ? (medicineId ?? null) : null,
          },
        },
      )
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as AdminSuggestion
    },
    onSuccess: () => invalidate(queryClient, ['suggestions', 'medicines']),
  })
}

export function useAdminUpdateSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      freshness: { fresh_hours: number; unknown_after_hours: number }
      radius: { options: number[]; max_km: number }
      disclaimer: string
    }): Promise<PlatformSettings> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH('/v1/admin/settings', { body })
      if (error || !data) {
        throw toApiError(error, response)
      }
      return data.data as unknown as PlatformSettings
    },
    onSuccess: (data) => {
      queryClient.setQueryData(adminKeys.settings, data)
      void invalidate(queryClient, [])
    },
  })
}
