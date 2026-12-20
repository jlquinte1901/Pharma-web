import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import { meQueryKey } from '@/shared/domain/session/api/sessionQueries'
import type {
  OrganizationDetail,
  OrganizationUpdatePayload,
} from '@/areas/portal/model/branch/types'

export function useOrganization(organizationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.organization(organizationId ?? 'none'),
    enabled: Boolean(organizationId),
    queryFn: async (): Promise<OrganizationDetail> => {
      const { data, error, response } = await api.GET('/v1/tenant/organizations/{organization}', {
        params: { path: { organization: organizationId as string } },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as OrganizationDetail
    },
  })
}

export function useUpdateOrganization(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: OrganizationUpdatePayload) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH('/v1/tenant/organizations/{organization}', {
        params: { path: { organization: organizationId } },
        body: payload,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as OrganizationDetail
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.organization(organizationId) }),
        queryClient.invalidateQueries({ queryKey: meQueryKey }),
      ])
    },
  })
}
