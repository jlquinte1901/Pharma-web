import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type { Invitation, Member, TenantRole } from '@/areas/portal/model/staff/types'

function invalidateStaffCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  organizationId: string,
  options: { invitations?: boolean; members?: boolean } = { invitations: true, members: true },
) {
  const tasks: Array<Promise<unknown>> = [
    queryClient.invalidateQueries({ queryKey: queryKeys.reports(organizationId) }),
  ]

  if (options.invitations) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: queryKeys.invitationsPrefix(organizationId),
      }),
    )
  }

  if (options.members) {
    tasks.push(queryClient.invalidateQueries({ queryKey: queryKeys.membersPrefix(organizationId) }))
  }

  return Promise.all(tasks)
}

export function useInviteMember(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: {
      email: string
      role: TenantRole
      branch_ids?: string[]
    }): Promise<Invitation> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/invitations',
        {
          params: { path: { organization: organizationId } },
          body: {
            email: payload.email,
            role: payload.role,
            branch_ids: payload.role === 'staff' ? (payload.branch_ids ?? []) : undefined,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Invitation
    },
    onSuccess: () => invalidateStaffCaches(queryClient, organizationId, { invitations: true }),
  })
}

export function useRevokeInvitation(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (invitationId: string): Promise<void> => {
      await ensureCsrfCookie()
      const { error, response } = await api.DELETE(
        '/v1/tenant/organizations/{organization}/invitations/{invitation}',
        {
          params: { path: { organization: organizationId, invitation: invitationId } },
        },
      )

      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => invalidateStaffCaches(queryClient, organizationId, { invitations: true }),
  })
}

export function useUpdateMember(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: {
      membershipId: string
      role?: TenantRole
      branch_ids?: string[]
    }): Promise<Member> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.PATCH(
        '/v1/tenant/organizations/{organization}/members/{membership}',
        {
          params: {
            path: { organization: organizationId, membership: payload.membershipId },
          },
          body: {
            role: payload.role,
            branch_ids: payload.role === 'staff' ? (payload.branch_ids ?? []) : undefined,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as Member
    },
    onSuccess: () => invalidateStaffCaches(queryClient, organizationId, { members: true }),
  })
}

export function useRemoveMember(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (membershipId: string): Promise<void> => {
      await ensureCsrfCookie()
      const { error, response } = await api.DELETE(
        '/v1/tenant/organizations/{organization}/members/{membership}',
        {
          params: { path: { organization: organizationId, membership: membershipId } },
        },
      )

      if (error) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => invalidateStaffCaches(queryClient, organizationId, { members: true }),
  })
}
