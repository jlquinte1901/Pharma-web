import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Branch, BranchPayload } from '@/areas/portal/model/branch/types'

export function useBranch(organizationId: string | undefined, branchId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.branch(organizationId ?? 'none', branchId ?? 'none'),
    enabled: Boolean(organizationId && branchId),
    queryFn: async (): Promise<Branch> => {
      const { data, error, response } = await api.GET(
        '/v1/tenant/organizations/{organization}/branches/{branch}',
        {
          params: {
            path: {
              organization: organizationId as string,
              branch: branchId as string,
            },
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Branch
    },
  })
}

export function useCreateBranch(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: BranchPayload) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/branches',
        {
          params: { path: { organization: organizationId } },
          body: payload,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Branch
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.branches(organizationId),
      })
    },
  })
}

export function useUpdateBranch(organizationId: string, branchId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: Partial<BranchPayload>) => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH(
        '/v1/tenant/organizations/{organization}/branches/{branch}',
        {
          params: { path: { organization: organizationId, branch: branchId } },
          body: payload,
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Branch
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.branches(organizationId) }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.branch(organizationId, branchId),
        }),
      ])
    },
  })
}
