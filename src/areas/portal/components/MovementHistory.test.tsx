import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { MovementHistory } from '@/areas/portal/components/MovementHistory'
import { buildMovement, buildPaginated } from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const MOVEMENTS_URL =
  '*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory/item-1/movements'

function renderHistory() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MovementHistory organizationId="org-a" branchId="branch-1" itemId="item-1" unit="tablet" />
    </QueryClientProvider>,
  )
}

describe('MovementHistory', () => {
  it('shows a read-only ledger and filters it by movement type', async () => {
    const requestedUrls: URL[] = []
    const movements = [
      buildMovement({
        id: 'movement-receipt',
        type: 'receipt',
        quantity_delta: 5,
        quantity_after: 15,
        reason: 'Delivery INV-1',
      }),
      buildMovement({
        id: 'movement-confirm',
        type: 'confirmation',
        quantity_delta: 0,
        quantity_after: 15,
        reason: 'Manual check',
      }),
      buildMovement({
        id: 'movement-sale',
        type: 'sale_adjustment',
        quantity_delta: -2,
        quantity_after: 13,
        reason: 'Dispensed',
      }),
    ]

    server.use(
      http.get(MOVEMENTS_URL, ({ request }) => {
        requestedUrls.push(new URL(request.url))
        return HttpResponse.json(buildPaginated(movements))
      }),
    )

    renderHistory()
    const user = userEvent.setup()

    expect(await screen.findByText('Delivery INV-1')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(within(table).getByText('Stock received')).toBeInTheDocument()
    expect(within(table).getByText('Stock confirmed')).toBeInTheDocument()
    expect(within(table).getByText('Sale / usage')).toBeInTheDocument()
    expect(within(table).getByText('+5 tablet')).toBeInTheDocument()
    expect(within(table).getByText('No change')).toBeInTheDocument()
    expect(within(table).getByText('−2 tablet')).toBeInTheDocument()
    expect(screen.getByText('Showing 3 of 3 movements.')).toBeInTheDocument()
    expect(requestedUrls[0].searchParams.get('per_page')).toBe('100')

    await user.selectOptions(screen.getByLabelText('Filter movements by type'), 'confirmation')

    expect(within(table).getByText('Stock confirmed')).toBeInTheDocument()
    expect(within(table).queryByText('Stock received')).not.toBeInTheDocument()
    expect(within(table).queryByText('Sale / usage')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 1 of 3 movements.')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Filter movements by type'), 'damage')

    expect(screen.getByText('No matching movements')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filter' }))
    expect(within(screen.getByRole('table')).getByText('Stock received')).toBeInTheDocument()
  })

  it('shows an empty state when the item has no movements yet', async () => {
    server.use(http.get(MOVEMENTS_URL, () => HttpResponse.json(buildPaginated([]))))

    renderHistory()

    expect(await screen.findByText('No stock movements yet')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows an error state when the ledger cannot be loaded', async () => {
    server.use(
      http.get(MOVEMENTS_URL, () =>
        HttpResponse.json({ message: 'Ledger unavailable.' }, { status: 500 }),
      ),
    )

    renderHistory()

    expect(
      await screen.findByRole('heading', { name: 'We could not load movement history' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Ledger unavailable.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument()
  })
})
