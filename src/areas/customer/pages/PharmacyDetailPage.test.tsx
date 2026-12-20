import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { PharmacyDetailPage } from '@/areas/customer/pages/PharmacyDetailPage'
import { DEFAULT_DISCLAIMER, buildBranchDetail } from '@/test/fixtures/customer'
import { server } from '@/test/msw/server'

function renderDetail(initialUrl: string, detail = buildBranchDetail()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const requests: URL[] = []

  server.use(
    http.get('*/api/v1/public/branches/:branchId', ({ request }) => {
      requests.push(new URL(request.url))
      return HttpResponse.json({
        data: detail,
        generated_at: '2026-12-20T08:15:30Z',
        disclaimer: DEFAULT_DISCLAIMER,
      })
    }),
  )

  const router = createMemoryRouter(
    [
      { path: '/pharmacies/:branchId', element: <PharmacyDetailPage /> },
      { path: '/', element: <p>Search home</p> },
    ],
    { initialEntries: [initialUrl] },
  )

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return { router, requests }
}

describe('PharmacyDetailPage', () => {
  it('shows listing, address, declared-location note, hours, directions and call buttons', async () => {
    const { requests } = renderDetail(
      '/pharmacies/branch-1?medicine_id=med-paracetamol-500&q=paracetamol&strength=500+mg&form=tablet&radius=5&area=Cagayan+de+Oro',
    )

    expect(
      await screen.findByRole('heading', { name: 'Demo Pharmacy - Downtown' }),
    ).toBeInTheDocument()

    expect(requests).toHaveLength(1)
    expect(requests[0].searchParams.get('medicine_id')).toBe('med-paracetamol-500')

    const banner = screen.getByRole('banner')
    expect(within(banner).queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument()
    expect(within(banner).queryByRole('link', { name: /pharmacy portal/i })).not.toBeInTheDocument()
    expect(within(banner).queryByRole('navigation')).not.toBeInTheDocument()

    expect(
      within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Pharmacy portal' }),
    ).toHaveAttribute('href', '/portal')

    expect(screen.getByText(/Paracetamol 500 mg tablet/)).toBeInTheDocument()
    expect(screen.getByText('In stock')).toBeInTheDocument()
    expect(screen.getByText(/Updated/)).toBeInTheDocument()
    expect(screen.getByText(/3\.50/)).toBeInTheDocument()

    expect(screen.getByText('Demo Street')).toBeInTheDocument()
    expect(screen.getByText('Poblacion, Cagayan de Oro, Misamis Oriental 9000')).toBeInTheDocument()
    expect(
      screen.getByText('Location declared by the pharmacy — not independently verified.'),
    ).toBeInTheDocument()

    const directions = screen.getByRole('link', { name: 'Directions' })
    expect(directions).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=8.4851%2C124.6472',
    )
    expect(directions).toHaveAttribute('target', '_blank')

    const call = screen.getByRole('link', { name: 'Call +639170000000' })
    expect(call).toHaveAttribute('href', 'tel:+639170000000')

    const hoursTable = screen.getByRole('table', { name: 'Opening hours by day' })
    const mondayRow = within(hoursTable).getByRole('row', { name: /Monday/ })
    expect(mondayRow).toHaveTextContent('08:00–18:00')
    const sundayRow = within(hoursTable).getByRole('row', { name: /Sunday/ })
    expect(sundayRow).toHaveTextContent('Closed')

    expect(screen.getByRole('note')).toHaveTextContent(DEFAULT_DISCLAIMER)
    expect(screen.getByText(/Information as of/)).toBeInTheDocument()

    const back = screen.getByRole('link', { name: 'Back to results' })
    const backHref = back.getAttribute('href') ?? ''
    expect(backHref).toContain('/?q=paracetamol')
    expect(backHref).toContain('strength=500+mg')
    expect(backHref).toContain('form=tablet')
    expect(backHref).toContain('radius=5')
    expect(backHref).toContain('area=Cagayan+de+Oro')
    expect(backHref).not.toContain('medicine_id')
    expect(backHref).not.toContain('lat=')
    expect(backHref).not.toContain('lng=')

    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/\b87\b/)
    expect(text).not.toMatch(/quantity/i)
  })

  it('explains reported out of stock differently from not listed', async () => {
    renderDetail(
      '/pharmacies/branch-1?medicine_id=med-paracetamol-500&q=paracetamol',
      buildBranchDetail({
        availability: 'out_of_stock',
        freshness: 'fresh',
        price: null,
      }),
    )

    expect(await screen.findByText('Out of stock')).toHaveAttribute('data-status', 'out_of_stock')
    expect(
      screen.getByText(
        'The pharmacy reported this medicine as out of stock. This is different from not listing it.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Not listed')).not.toBeInTheDocument()
    expect(screen.queryByText(/Reported price/)).not.toBeInTheDocument()
  })

  it('shows not listed without claiming the pharmacy has no stock', async () => {
    server.use(
      http.get('*/api/v1/public/branches/:branchId', () =>
        HttpResponse.json({
          data: buildBranchDetail({
            availability: 'not_listed',
            freshness: null,
            listing: null,
            product: null,
            price: null,
            last_confirmed_at: null,
          }),
          generated_at: '2026-12-20T08:15:30Z',
          disclaimer: DEFAULT_DISCLAIMER,
        }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        { path: '/pharmacies/:branchId', element: <PharmacyDetailPage /> },
        { path: '/', element: <p>Search home</p> },
      ],
      { initialEntries: ['/pharmacies/branch-1?medicine_id=med-paracetamol-500&q=paracetamol'] },
    )

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Not listed')).toHaveAttribute('data-status', 'not_listed')
    expect(screen.getByText(/has not listed this medicine in PharmaSpot/i)).toBeInTheDocument()
    expect(screen.queryByText('Out of stock')).not.toBeInTheDocument()
    expect(screen.queryByText(/Reported price/)).not.toBeInTheDocument()
  })

  it('shows a not-found state for an unknown pharmacy', async () => {
    server.use(
      http.get('*/api/v1/public/branches/:branchId', () =>
        HttpResponse.json({ message: 'Pharmacy not found.' }, { status: 404 }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const router = createMemoryRouter(
      [
        { path: '/pharmacies/:branchId', element: <PharmacyDetailPage /> },
        { path: '/', element: <p>Search home</p> },
      ],
      { initialEntries: ['/pharmacies/missing-branch?medicine_id=med-paracetamol-500'] },
    )

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Pharmacy not found' })).toBeInTheDocument()
  })
})
