import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Paginated } from '@/shared/api/types'
import type {
  AuditLogEntry,
  CatalogSuggestion,
  CatalogSuggestionStatus,
  ReportFilter,
  ReportItem,
  ReportMovement,
  ReportSummary,
} from '@/areas/portal/model/reports/types'

type QueryFilter = ReportFilter

function reportQuery(filter: QueryFilter) {
  return {
    branch_id: filter.branch_id,
    action: filter.action,
    from: filter.from,
    to: filter.to,
    page: filter.page,
    per_page: filter.per_page,
  }
}

export function useReportSummary(
  organizationId: string,
  filter: Pick<ReportFilter, 'branch_id'>,
  enabled = true,
) {
  const normalized = { branch_id: filter.branch_id }

  return useQuery({
    queryKey: queryKeys.reportSummary(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    queryFn: async (): Promise<ReportSummary> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/reports/summary',
        {
          params: {
            path: { organization: organizationId },
            query: { branch_id: normalized.branch_id },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as ReportSummary
    },
  })
}

export function useLowStockReport(
  organizationId: string,
  filter: Pick<ReportFilter, 'branch_id' | 'page' | 'per_page'>,
  enabled = true,
) {
  const normalized = {
    branch_id: filter.branch_id,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  }

  return useQuery({
    queryKey: queryKeys.reportLowStock(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<ReportItem>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/reports/low-stock',
        {
          params: {
            path: { organization: organizationId },
            query: normalized,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<ReportItem>
    },
  })
}

export function useStaleItemsReport(
  organizationId: string,
  filter: Pick<ReportFilter, 'branch_id' | 'page' | 'per_page'>,
  enabled = true,
) {
  const normalized = {
    branch_id: filter.branch_id,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  }

  return useQuery({
    queryKey: queryKeys.reportStaleItems(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<ReportItem>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/reports/stale-items',
        {
          params: {
            path: { organization: organizationId },
            query: normalized,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<ReportItem>
    },
  })
}

export function useReportMovements(organizationId: string, filter: QueryFilter, enabled = true) {
  const normalized = reportQuery({
    ...filter,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  })

  return useQuery({
    queryKey: queryKeys.reportMovements(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<ReportMovement>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/reports/movements',
        {
          params: {
            path: { organization: organizationId },
            query: {
              branch_id: normalized.branch_id,
              from: normalized.from,
              to: normalized.to,
              page: normalized.page,
              per_page: normalized.per_page,
            },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<ReportMovement>
    },
  })
}

export function useStaffActivity(organizationId: string, filter: QueryFilter, enabled = true) {
  const normalized = reportQuery({
    ...filter,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  })

  return useQuery({
    queryKey: queryKeys.reportStaffActivity(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<AuditLogEntry>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/reports/staff-activity',
        {
          params: {
            path: { organization: organizationId },
            query: {
              action: normalized.action,
              from: normalized.from,
              to: normalized.to,
              page: normalized.page,
              per_page: normalized.per_page,
            },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<AuditLogEntry>
    },
  })
}

export function useAuditLogs(
  organizationId: string,
  filter: { action?: string; from?: string; to?: string; page?: number; per_page?: number },
  enabled = true,
) {
  const normalized = {
    action: filter.action,
    from: filter.from,
    to: filter.to,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  }

  return useQuery({
    queryKey: queryKeys.auditLogs(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<AuditLogEntry>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/audit-logs',
        {
          params: {
            path: { organization: organizationId },
            query: normalized,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<AuditLogEntry>
    },
  })
}

export function useCatalogSuggestions(
  organizationId: string,
  filter: { status?: CatalogSuggestionStatus; page?: number; per_page?: number },
  enabled = true,
) {
  const normalized = {
    status: filter.status,
    page: filter.page ?? 1,
    per_page: filter.per_page ?? 10,
  }

  return useQuery({
    queryKey: queryKeys.catalogSuggestions(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<CatalogSuggestion>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/catalog/suggestions',
        {
          params: {
            path: { organization: organizationId },
            query: normalized,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data as unknown as Paginated<CatalogSuggestion>
    },
  })
}
