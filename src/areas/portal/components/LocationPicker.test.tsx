import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LocationPicker } from '@/areas/portal/components/LocationPicker'

describe('LocationPicker', () => {
  it('shows declared status and manual coordinates when no map style is configured', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <LocationPicker
          value={{ latitude: null, longitude: null, source: null }}
          onChange={() => undefined}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText('Declared')).toBeInTheDocument()
    expect(screen.getByText(/Location declared by you/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Latitude')).toBeInTheDocument()
    expect(screen.getByLabelText('Longitude')).toBeInTheDocument()
    expect(screen.getByText(/VITE_MAP_STYLE_URL/)).toBeInTheDocument()
  })
})
