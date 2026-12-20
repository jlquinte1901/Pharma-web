import { useQuery } from '@tanstack/react-query'
import { useDebouncedValue } from '@/areas/customer/model/useDebouncedValue'
import type { MedicineSuggestion } from '@/areas/customer/model/discovery/types'
import { api } from '@/shared/api/client'
import { ApiError, toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'

export const SUGGESTION_DEBOUNCE_MS = 250

/**
 * Debounced medicine autocomplete. React Query aborts the in-flight request
 * through the query signal whenever the debounced term changes or the
 * component unmounts.
 */
export function useMedicineSuggestions(query: string, enabled: boolean) {
  const trimmed = query.trim()
  const debounced = useDebouncedValue(trimmed, SUGGESTION_DEBOUNCE_MS)
  const ready = enabled && debounced.length >= 2

  return useQuery({
    queryKey: queryKeys.medicineSuggestions(debounced),
    enabled: ready,
    staleTime: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/v1/public/medicines/suggest', {
        params: { query: { q: debounced, limit: 8 } },
        signal,
      })

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as MedicineSuggestion[]
    },
  })
}

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  )
}

export function shouldRetryPublicQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }

  if (error instanceof ApiError && error.status === 503) {
    return false
  }

  return failureCount < 1
}
