import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CustomerLocationProvider } from '@/areas/customer/components/CustomerLocationProvider'
import { SearchPage } from '@/areas/customer/pages/SearchPage'
import { buildBranch, buildSearchResponse, buildSearchResult } from '@/test/fixtures/customer'
import { server } from '@/test/msw/server'

function renderSearch(initialUrl: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <CustomerLocationProvider>
            <SearchPage />
          </CustomerLocationProvider>
        ),
      },
      { path: '/pharmacies/:branchId', element: <p>Pharmacy detail route</p> },
    ],
    { initialEntries: [initialUrl] },
  )

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return router
}

describe('SearchPage', () => {
  it('renders grouped results without quantities and keeps not listed distinct from out of stock', async () => {
    const searchRequests: URL[] = []
    const fresh = {
      ...buildSearchResult({
        branch: buildBranch({ id: 'branch-fresh', name: 'Demo Pharmacy - Downtown' }),
        rank_tier: 1,
        availability: 'in_stock',
        freshness: 'fresh',
      }),
      // Public API never returns stock counts; extra fields must be ignored if ever present.
      quantity: 87,
    }
    const outOfStock = buildSearchResult({
      branch: buildBranch({ id: 'branch-out', name: 'CarePoint - Lapasan' }),
      rank_tier: 4,
      availability: 'out_of_stock',
      freshness: 'fresh',
      price: null,
    })
    const notListed = buildSearchResult({
      branch: buildBranch({ id: 'branch-none', name: 'MediLink - Carmen' }),
      rank_tier: 5,
      availability: 'not_listed',
      freshness: null,
      listing: null,
      price: null,
      last_confirmed_at: null,
    })

    server.use(
      http.get('*/api/v1/public/search', ({ request }) => {
        searchRequests.push(new URL(request.url))
        return HttpResponse.json(buildSearchResponse([fresh, outOfStock, notListed]))
      }),
    )

    renderSearch('/?q=paracetamol&radius=5&area=Cagayan+de+Oro')

    expect(await screen.findByText('Demo Pharmacy - Downtown')).toBeInTheDocument()

    expect(searchRequests).toHaveLength(1)
    expect(searchRequests[0].searchParams.get('q')).toBe('paracetamol')
    expect(searchRequests[0].searchParams.get('area')).toBe('Cagayan de Oro')
    expect(searchRequests[0].searchParams.get('radius_km')).toBe('5')
    expect(searchRequests[0].searchParams.has('lat')).toBe(false)
    expect(searchRequests[0].searchParams.has('lng')).toBe(false)

    expect(
      screen.getByRole('heading', { name: 'Available · recently confirmed' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reported out of stock' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Not listed' })).toBeInTheDocument()

    const freshCard = screen.getByTestId('result-card-branch-fresh')
    expect(within(freshCard).getByText(/1\.2 km away/)).toBeInTheDocument()
    expect(within(freshCard).getByText('Brand: Biogesic · 10 tablets')).toBeInTheDocument()
    expect(within(freshCard).getByText('Paracetamol · 500 mg · tablet')).toBeInTheDocument()
    expect(within(freshCard).getByText('In stock')).toBeInTheDocument()
    expect(within(freshCard).getByText(/Updated/)).toBeInTheDocument()
    expect(within(freshCard).getByText(/3\.50/)).toBeInTheDocument()
    expect(within(freshCard).getByText('Open now')).toBeInTheDocument()

    const outCard = screen.getByTestId('result-card-branch-out')
    expect(within(outCard).getByText('Out of stock')).toHaveAttribute('data-status', 'out_of_stock')
    expect(within(outCard).queryByText('Not listed')).not.toBeInTheDocument()

    const notListedCard = screen.getByTestId('result-card-branch-none')
    expect(within(notListedCard).getByText('Not listed')).toHaveAttribute(
      'data-status',
      'not_listed',
    )
    expect(within(notListedCard).queryByText('Out of stock')).not.toBeInTheDocument()

    const pageText = document.body.textContent ?? ''
    expect(pageText).not.toMatch(/\b87\b/)
    expect(pageText).not.toMatch(/quantity/i)
    expect(pageText).not.toMatch(/in stock[^.]*\d+\s*(tablet|unit|capsule|box)/i)

    expect(screen.getByText(/Results as of/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh results' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent(
      'Availability is reported by pharmacies and may have changed.',
    )
  })

  it('sends manual coordinates to the API without writing them into the URL', async () => {
    const searchRequests: URL[] = []

    server.use(
      http.get('*/api/v1/public/search', ({ request }) => {
        searchRequests.push(new URL(request.url))
        return HttpResponse.json(buildSearchResponse([buildSearchResult()]))
      }),
    )

    const router = renderSearch('/?q=paracetamol&area=Cagayan+de+Oro')
    expect(await screen.findByText('Demo Pharmacy - Downtown')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.click(screen.getByText(/Enter coordinates manually/i))
    await user.type(screen.getByLabelText('Latitude'), '8.4851')
    await user.type(screen.getByLabelText('Longitude'), '124.6472')
    await user.click(screen.getByRole('button', { name: 'Use these coordinates' }))

    await waitFor(() => {
      expect(
        searchRequests.some(
          (url) =>
            url.searchParams.get('lat') === '8.4851' && url.searchParams.get('lng') === '124.6472',
        ),
      ).toBe(true)
    })

    const latest = searchRequests[searchRequests.length - 1]
    expect(latest.searchParams.get('lat')).toBe('8.4851')
    expect(latest.searchParams.get('lng')).toBe('124.6472')
    expect(latest.searchParams.has('area')).toBe(false)

    const search = router.state.location.search
    expect(search).toContain('q=paracetamol')
    expect(search).not.toContain('lat=')
    expect(search).not.toContain('lng=')
    expect(search).not.toContain('8.4851')
    expect(search).not.toContain('124.6472')
    expect(search).not.toContain('area=')

    expect(await screen.findByText('Search point: Entered coordinates')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use these coordinates' })).toBeInTheDocument()
  })

  it('suggests a wider radius when no pharmacies are found', async () => {
    const requestedRadius: string[] = []

    server.use(
      http.get('*/api/v1/public/search', ({ request }) => {
        requestedRadius.push(new URL(request.url).searchParams.get('radius_km') ?? '')
        return HttpResponse.json(buildSearchResponse([]))
      }),
    )

    const router = renderSearch('/?q=paracetamol&area=Cagayan+de+Oro')

    expect(
      await screen.findByRole('heading', { name: 'No pharmacies found within 5 km' }),
    ).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Widen search to 10 km' }))

    expect(
      await screen.findByRole('heading', { name: 'No pharmacies found within 10 km' }),
    ).toBeInTheDocument()
    expect(requestedRadius).toEqual(['5', '10'])
    expect(router.state.location.search).toContain('radius=10')
  })

  it('shows a dedicated rate-limit state when the search API returns 429', async () => {
    server.use(
      http.get('*/api/v1/public/search', () =>
        HttpResponse.json({ message: 'Too many attempts.' }, { status: 429 }),
      ),
    )

    renderSearch('/?q=paracetamol&area=Cagayan+de+Oro')

    expect(
      await screen.findByRole('heading', { name: 'Too many searches right now' }),
    ).toBeInTheDocument()
  })

  it('starts with a search-first home and waits for a location before searching', async () => {
    const searchRequests: URL[] = []

    server.use(
      http.get('*/api/v1/public/search', ({ request }) => {
        searchRequests.push(new URL(request.url))
        return HttpResponse.json(buildSearchResponse([]))
      }),
    )

    const router = renderSearch('/')

    expect(
      screen.getByRole('heading', {
        name: 'Check reported medicine availability before you travel.',
      }),
    ).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'What do these labels mean?' }))
    expect(
      await screen.findByRole('heading', { name: 'What the availability labels mean' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close dialog' }))

    const banner = screen.getByRole('banner')
    expect(within(banner).queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument()
    expect(within(banner).queryByRole('link', { name: /pharmacy portal/i })).not.toBeInTheDocument()
    expect(within(banner).queryByRole('navigation')).not.toBeInTheDocument()

    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByRole('link', { name: 'Pharmacy portal' })).toHaveAttribute(
      'href',
      '/portal',
    )
    expect(within(footer).queryByText(/sign in/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Paracetamol' }))

    expect(router.state.location.search).toBe('?q=Paracetamol')
    expect(await screen.findByText('Where should we search?')).toBeInTheDocument()
    expect(searchRequests).toHaveLength(0)
  })

  it('offers Use map centre when device location times out instead of forcing manual coordinates', async () => {
    const searchRequests: URL[] = []
    const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
    const originalPermissions = Object.getOwnPropertyDescriptor(navigator, 'permissions')

    server.use(
      http.get('*/api/v1/public/search', ({ request }) => {
        searchRequests.push(new URL(request.url))
        return HttpResponse.json(buildSearchResponse([buildSearchResult()]))
      }),
    )

    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
    })
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((_success: PositionCallback, error?: PositionErrorCallback) => {
          error?.({ code: 3 } as GeolocationPositionError)
        }),
      },
    })

    try {
      const router = renderSearch('/?q=paracetamol')
      const user = userEvent.setup()

      await user.click(screen.getAllByRole('button', { name: 'Use my location' })[0])

      expect(await screen.findByText(/Location took too long/)).toBeInTheDocument()
      expect(screen.queryByLabelText('Latitude')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Use map centre' }))

      await waitFor(() => {
        expect(
          searchRequests.some(
            (url) =>
              url.searchParams.get('lat') === '8.9475' &&
              url.searchParams.get('lng') === '125.5406',
          ),
        ).toBe(true)
      })

      expect(await screen.findByText('Demo Pharmacy - Downtown')).toBeInTheDocument()
      expect(router.state.location.search).toContain('q=paracetamol')
      expect(router.state.location.search).not.toContain('lat=')
      expect(router.state.location.search).not.toContain('lng=')
    } finally {
      if (originalGeolocation) {
        Object.defineProperty(navigator, 'geolocation', originalGeolocation)
      } else {
        delete (navigator as unknown as Record<string, unknown>).geolocation
      }

      if (originalPermissions) {
        Object.defineProperty(navigator, 'permissions', originalPermissions)
      } else {
        delete (navigator as unknown as Record<string, unknown>).permissions
      }
    }
  })
})
