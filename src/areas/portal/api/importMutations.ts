import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type {
  ImportMode,
  ImportRecord,
  ImportRow,
  ImportTemplate,
} from '@/areas/portal/model/imports/types'

export function useUploadImport(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ file, mode }: { file: File; mode: ImportMode }): Promise<ImportRecord> => {
      await ensureCsrfCookie()
      const form = new FormData()
      form.append('file', file)
      form.append('mode', mode)

      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/imports',
        {
          params: { path: { organization: organizationId, branch: branchId } },
          body: form as never,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportRecord
    },
    onSuccess: async (record) => {
      queryClient.setQueryData(queryKeys.importDetail(organizationId, branchId, record.id), record)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.imports(organizationId, branchId),
      })
    },
  })
}

export function useUpdateImportMapping(organizationId: string, branchId: string, importId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (mapping: Record<string, number>): Promise<ImportRecord> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH(
        '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}/mapping',
        {
          params: {
            path: { organization: organizationId, branch: branchId, import: importId },
          },
          body: { mapping } as never,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportRecord
    },
    onSuccess: async (record) => {
      queryClient.setQueryData(queryKeys.importDetail(organizationId, branchId, importId), record)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.importRowsPrefix(organizationId, branchId, importId),
      })
    },
  })
}

export function useMatchImportRow(organizationId: string, branchId: string, importId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      rowId,
      medicineId,
      productId = null,
    }: {
      rowId: string
      medicineId: string
      productId?: string | null
    }): Promise<ImportRow> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH(
        '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}/rows/{row}/match',
        {
          params: {
            path: {
              organization: organizationId,
              branch: branchId,
              import: importId,
              row: rowId,
            },
          },
          body: { medicine_id: medicineId, product_id: productId },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportRow
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.importDetail(organizationId, branchId, importId),
      })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.importRowsPrefix(organizationId, branchId, importId),
      })
    },
  })
}

export function useApproveImport(organizationId: string, branchId: string, importId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ force = false }: { force?: boolean } = {}): Promise<ImportRecord> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}/approve',
        {
          params: {
            path: { organization: organizationId, branch: branchId, import: importId },
          },
          body: { force },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportRecord
    },
    onSuccess: async (record) => {
      queryClient.setQueryData(queryKeys.importDetail(organizationId, branchId, importId), record)
      await queryClient.invalidateQueries({
        queryKey: queryKeys.imports(organizationId, branchId),
      })
    },
  })
}

export function useCancelImport(organizationId: string, branchId: string, importId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (): Promise<void> => {
      await ensureCsrfCookie()
      const { error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}/cancel',
        {
          params: {
            path: { organization: organizationId, branch: branchId, import: importId },
          },
        },
      )

      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.importDetail(organizationId, branchId, importId),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.imports(organizationId, branchId),
        }),
      ])
    },
  })
}

export function useSaveImportTemplate(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      name,
      mapping,
    }: {
      name: string
      mapping: Record<string, number>
    }): Promise<ImportTemplate> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches/{branch}/import-templates',
        {
          params: { path: { organization: organizationId, branch: branchId } },
          body: { name, mapping } as never,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportTemplate
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.importTemplates(organizationId, branchId),
      })
    },
  })
}

export function useDeleteImportTemplate(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (templateId: string): Promise<void> => {
      await ensureCsrfCookie()
      const { error, response } = await api.DELETE(
        '/v1/tenant/organizations/{organization}/branches/{branch}/import-templates/{template}',
        {
          params: {
            path: {
              organization: organizationId,
              branch: branchId,
              template: templateId,
            },
          },
        },
      )

      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.importTemplates(organizationId, branchId),
      })
    },
  })
}
