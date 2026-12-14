import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'

export function useRecoveryCodes(enabled: boolean) {
  return useQuery({
    queryKey: ['auth', 'recovery-codes'],
    enabled,
    queryFn: async (): Promise<string[]> => {
      const { data, error, response } = await api.GET('/v1/auth/two-factor/recovery-codes', {})

      if (error || !data) {
        throw new Error(`Unable to load recovery codes (${response.status}).`)
      }

      return (data.data.recovery_codes as unknown[]).filter(
        (code): code is string => typeof code === 'string',
      )
    },
    retry: false,
  })
}
