import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Paginated } from '@/shared/api/types'
import type { Invitation, Member } from '@/areas/portal/model/staff/types'

export type ListParams = { page?: number; per_page?: number }

export function useMembers(organizationId: string, params: ListParams = {}, enabled = true) {
  const normalized = { page: params.page ?? 1, per_page: params.per_page ?? 50 }

  return useQuery({
    queryKey: queryKeys.members(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<Member>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/members',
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

      return data as unknown as Paginated<Member>
    },
  })
}

export function useInvitations(organizationId: string, params: ListParams = {}, enabled = true) {
  const normalized = { page: params.page ?? 1, per_page: params.per_page ?? 50 }

  return useQuery({
    queryKey: queryKeys.invitations(organizationId, normalized),
    enabled: enabled && Boolean(organizationId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Paginated<Invitation>> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/invitations',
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

      return data as unknown as Paginated<Invitation>
    },
  })
}
