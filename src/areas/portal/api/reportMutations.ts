import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { toApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/queryKeys'
import type {
  CatalogSuggestion,
  CatalogSuggestionPayload,
} from '@/areas/portal/model/reports/types'

export function useSubmitCatalogSuggestion(organizationId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CatalogSuggestionPayload): Promise<CatalogSuggestion> => {
      await ensureCsrfCookie()
      const { data, error, response } = await api.POST(
        '/v1/tenant/organizations/{organization}/catalog/suggestions',
        {
          params: { path: { organization: organizationId } },
          body: {
            proposed_name: payload.proposed_name,
            strength: payload.strength,
            dosage_form: payload.dosage_form,
            brand: payload.brand ?? null,
            notes: payload.notes ?? null,
          },
        },
      )

      if (error || !data) {
        throw toApiError(error, response)
      }

      return data.data as unknown as CatalogSuggestion
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.catalogSuggestionsPrefix(organizationId),
        }),
        queryClient.invalidateQueries({ queryKey: queryKeys.reports(organizationId) }),
      ])
    },
  })
}
