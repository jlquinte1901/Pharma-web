import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { meQueryKey } from '@/shared/domain/session/api/sessionQueries'

type LoginInput = {
  email: string
  password: string
  remember: boolean
}

type ChallengeInput = {
  code?: string
  recovery_code?: string
}

type ResetInput = {
  token: string
  email: string
  password: string
  password_confirmation: string
}

type AcceptInvitationInput = {
  token: string
  name: string
  password: string
  password_confirmation: string
}

export type TwoFactorSetupPayload = {
  secret: string
  qr_code_svg: string
  recovery_codes: string[]
}

export type TwoFactorConfirmationPayload = {
  message: string
  recovery_codes: string[]
}

export function useLogin() {
  return useMutation({
    mutationFn: async (input: LoginInput) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/login', {
        body: input,
      })

      if (response.status === 423) {
        return { status: 'two_factor' as const }
      }

      if (error || !data) {
        throw toApiError(error, response)
      }

      return { status: 'authenticated' as const, user: data.data }
    },
  })
}

export function useTwoFactorChallenge() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: ChallengeInput) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/two-factor-challenge', {
        body: input,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      await queryClient.invalidateQueries({ queryKey: meQueryKey })

      return data.data
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      await ensureCsrfCookie()
      const { error, response } = await api.POST('/v1/auth/logout', {})

      if (error && response.status !== 401) {
        throw toApiError(error, response)
      }
    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (email: string) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/forgot-password', {
        body: { email },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data.message
    },
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (input: ResetInput) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/reset-password', {
        body: input,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data.message
    },
  })
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: AcceptInvitationInput) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/accept-invitation', {
        body: input,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      await queryClient.invalidateQueries({ queryKey: meQueryKey })

      return data.data
    },
  })
}

export function useEnableTwoFactor() {
  return useMutation({
    mutationFn: async () => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/two-factor/enable', {})

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as TwoFactorSetupPayload
    },
  })
}

export function useConfirmTwoFactor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (code: string) => {
      await ensureCsrfCookie()

      const { data, error, response } = await api.POST('/v1/auth/two-factor/confirm', {
        body: { code },
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      await queryClient.invalidateQueries({ queryKey: meQueryKey })

      return data.data as unknown as TwoFactorConfirmationPayload
    },
  })
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (password: string) => {
      await ensureCsrfCookie()
      const { error, response } = await api.DELETE('/v1/auth/two-factor/disable', {
        params: { query: { password } },
      })

      if (error) {
        throw toApiError(error, response)
      }

      if (response.status >= 400) {
        throw new Error(`Unable to disable 2FA (${response.status}).`)
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: meQueryKey })
    },
  })
}
