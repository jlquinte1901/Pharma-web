import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { meQueryKey } from '@/entities/session/api/sessionQueries'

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
        throw error ?? new Error(`Login failed (${response.status}).`)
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
        throw error ?? new Error(`Two-factor challenge failed (${response.status}).`)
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
        throw error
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
        throw error ?? new Error(`Unable to request a reset link (${response.status}).`)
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
        throw error ?? new Error(`Unable to reset the password (${response.status}).`)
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
        throw error ?? new Error(`Unable to accept the invitation (${response.status}).`)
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
        throw error ?? new Error(`Unable to start 2FA setup (${response.status}).`)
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
        throw error ?? new Error(`Unable to confirm 2FA (${response.status}).`)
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
        throw error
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
