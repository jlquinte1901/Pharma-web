import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'

export function useRecoveryCodes(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.recoveryCodes,
    enabled,
    queryFn: async (): Promise<string[]> => {
      const { data, error, response } = await api.GET('/v1/auth/two-factor/recovery-codes', {})

      if (error || !data) {
        throw toApiError(error, response)
      }

      return (data.data.recovery_codes as unknown[]).filter(
        (code): code is string => typeof code === 'string',
      )
    },
    retry: false,
  })
}
