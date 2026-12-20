import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/msw/server'
import { usePublicConfig } from '@/areas/customer/api/usePublicConfig'

describe('usePublicConfig', () => {
  it('loads public config through the typed API client', async () => {
    server.use(
      http.get('*/api/v1/public/config', () =>
        HttpResponse.json({
          data: {
            freshness: { fresh_hours: 48, unknown_after_hours: 168 },
            radius_options_km: [2, 5, 10],
            max_radius_km: 50,
            disclaimer: 'Call to confirm.',
          },
          generated_at: '2026-12-20T00:00:00Z',
        }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )

    const { result } = renderHook(() => usePublicConfig(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data?.data.freshness.fresh_hours).toBe(48)
  })
})
