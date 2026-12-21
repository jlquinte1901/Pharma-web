import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { InventoryEditPage } from '@/areas/portal/pages/InventoryEditPage'
import {
  buildAdjustmentResult,
  buildInventoryItem,
  buildMovement,
  buildPaginated,
} from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const ITEM_URL = '*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory/item-1'

function renderEditPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={['/portal/organizations/org-a/branches/branch-1/inventory/item-1']}
      >
        <Routes>
          <Route
            path="/portal/organizations/:organizationId/branches/:branchId/inventory/:itemId"
            element={<InventoryEditPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('InventoryEditPage daily stock workflow', () => {
  it('adjusts stock, refreshes freshness and the customer preview, and shows movement history', async () => {
    let current = buildInventoryItem({
      id: 'item-1',
      local_name: 'Paracetamol 500 mg tablet',
      quantity: 10,
      low_stock_threshold: 5,
      freshness: 'unknown',
      last_stock_confirmed_at: null,
      availability: 'in_stock',
    })
    let resolveAdjust: (() => void) | null = null
    let adjustRequests = 0
    let movementRequests = 0

    server.use(
      http.get(ITEM_URL, () => HttpResponse.json({ data: current })),
      http.get(`${ITEM_URL}/match-candidates`, () => HttpResponse.json({ data: [] })),
      http.get(`${ITEM_URL}/movements`, () => {
        movementRequests += 1
        return HttpResponse.json(
          buildPaginated([
            buildMovement({
              id: 'movement-confirm',
              type: 'confirmation',
              quantity_delta: 0,
              quantity_after: 10,
              reason: 'Manual check',
              created_at: '2026-12-20T09:00:00Z',
            }),
          ]),
        )
      }),
      http.post(`${ITEM_URL}/adjustments`, async () => {
        adjustRequests += 1

        await new Promise<void>((resolve) => {
          resolveAdjust = resolve
        })

        current = buildInventoryItem({
          id: 'item-1',
          local_name: 'Paracetamol 500 mg tablet',
          quantity: 0,
          low_stock_threshold: 5,
          freshness: 'fresh',
          last_stock_confirmed_at: '2026-12-21T09:00:00Z',
          availability: 'out_of_stock',
        })

        return HttpResponse.json(
          {
            data: buildAdjustmentResult({
              movement: buildMovement({
                type: 'sale_adjustment',
                quantity_delta: -10,
                quantity_after: 0,
                reason: 'All dispensed',
              }),
              item: current,
            }),
          },
          { status: 201 },
        )
      }),
    )

    renderEditPage()
    const preview = (await screen.findByText('Preview as customer')).closest(
      'section',
    ) as HTMLElement
    expect(await screen.findByText('Availability unknown')).toBeInTheDocument()

    const stockSection = screen.getByRole('region', { name: 'Stock on hand' })
    expect(within(stockSection).getByText('10')).toBeInTheDocument()
    expect(within(stockSection).getByText('Not updated recently')).toBeInTheDocument()

    expect(await screen.findByText('Manual check')).toBeInTheDocument()
    expect(movementRequests).toBeGreaterThanOrEqual(1)

    const user = userEvent.setup()
    await user.click(within(stockSection).getByRole('button', { name: 'Adjust stock' }))

    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(within(dialog).getByLabelText('Adjustment type'), 'sale_adjustment')
    await user.type(within(dialog).getByLabelText('Quantity sold or used'), '10')
    await user.type(within(dialog).getByLabelText('Reason (optional)'), 'All dispensed')
    expect(
      within(dialog).getByText('After saving, this item will show as out of stock.'),
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }))

    await waitFor(() => expect(adjustRequests).toBe(1))

    // Not optimistic: both the stock figure and customer preview wait for the server.
    expect(within(stockSection).getByText('10')).toBeInTheDocument()
    expect(within(preview).getByText('Availability unknown')).toBeInTheDocument()

    await act(async () => {
      resolveAdjust?.()
    })

    expect(
      await screen.findByText(/Stock for Paracetamol 500 mg tablet updated to 0 tablet/),
    ).toBeInTheDocument()
    await waitFor(() => expect(within(stockSection).getByText('0')).toBeInTheDocument())
    expect(within(stockSection).getByText(/Updated/)).toBeInTheDocument()
    expect(within(preview).getByText('Out of stock')).toBeInTheDocument()
    expect(within(preview).getByText(/Updated/)).toBeInTheDocument()
  })
})
