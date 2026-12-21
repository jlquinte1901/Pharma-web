import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Paginated } from '@/shared/api/types'
import type {
  ImportListParams,
  ImportRecord,
  ImportRow,
  ImportRowListParams,
  ImportTemplate,
} from '@/areas/portal/model/imports/types'

const IMPORT_PAGE_MAX = 100

export async function fetchImportsPage(
  organizationId: string,
  branchId: string,
  params: ImportListParams,
): Promise<Paginated<ImportRecord>> {
  const { data, error, response } = await api.GET(
    '/v1/tenant/organizations/{organization}/branches/{branch}/imports',
    {
      params: {
        path: { organization: organizationId, branch: branchId },
        query: {
          status: params.status,
          mode: params.mode,
          page: params.page,
          per_page: params.per_page,
        },
      },
    },
  )

  if (error || !data) {
    throw toApiError(error, response)
  }

  return data as unknown as Paginated<ImportRecord>
}

export async function fetchImportRecord(
  organizationId: string,
  branchId: string,
  importId: string,
): Promise<ImportRecord> {
  const { data, error, response } = await api.GET(
    '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}',
    {
      params: {
        path: { organization: organizationId, branch: branchId, import: importId },
      },
    },
  )

  if (error || !data) {
    throw toApiError(error, response)
  }

  return data.data as unknown as ImportRecord
}

export async function fetchImportRowsPage(
  organizationId: string,
  branchId: string,
  importId: string,
  params: ImportRowListParams,
): Promise<Paginated<ImportRow>> {
  const { data, error, response } = await api.GET(
    '/v1/tenant/organizations/{organization}/branches/{branch}/imports/{import}/rows',
    {
      params: {
        path: { organization: organizationId, branch: branchId, import: importId },
        query: {
          action: params.action,
          match_status: params.match_status,
          page: params.page,
          per_page: params.per_page,
        },
      },
    },
  )

  if (error || !data) {
    throw toApiError(error, response)
  }

  return data as unknown as Paginated<ImportRow>
}

export function useImports(
  organizationId: string,
  branchId: string,
  params: ImportListParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.importList(organizationId, branchId, params),
    enabled: enabled && Boolean(organizationId && branchId),
    queryFn: () => fetchImportsPage(organizationId, branchId, params),
    placeholderData: keepPreviousData,
  })
}

export function useImport(
  organizationId: string,
  branchId: string,
  importId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.importDetail(organizationId, branchId, importId ?? 'none'),
    enabled: enabled && Boolean(organizationId && branchId && importId),
    staleTime: 0,
    queryFn: () => fetchImportRecord(organizationId, branchId, importId as string),
  })
}

export function useImportRows(
  organizationId: string,
  branchId: string,
  importId: string | undefined,
  params: ImportRowListParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.importRows(organizationId, branchId, importId ?? 'none', params),
    enabled: enabled && Boolean(organizationId && branchId && importId),
    queryFn: () => fetchImportRowsPage(organizationId, branchId, importId as string, params),
    placeholderData: keepPreviousData,
  })
}

export function useImportTemplates(organizationId: string, branchId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.importTemplates(organizationId, branchId),
    enabled: enabled && Boolean(organizationId && branchId),
    queryFn: async (): Promise<ImportTemplate[]> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches/{branch}/import-templates',
        {
          params: { path: { organization: organizationId, branch: branchId } },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ImportTemplate[]
    },
  })
}

/**
 * Loads every rejected row page so the client can offer a complete CSV download.
 */
export async function fetchAllRejectedRows(
  organizationId: string,
  branchId: string,
  importId: string,
): Promise<ImportRow[]> {
  const rows: ImportRow[] = []
  let page = 1
  let lastPage = 1

  do {
    const result = await fetchImportRowsPage(organizationId, branchId, importId, {
      action: 'reject',
      page,
      per_page: IMPORT_PAGE_MAX,
    })
    rows.push(...result.data)
    lastPage = result.meta.last_page
    page += 1
  } while (page <= lastPage && page <= 50)

  return rows
}
