import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/msw/server'
import { InventoryListPage } from '@/areas/portal/pages/InventoryListPage'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'

const me = {
  id: 'user-owner',
  name: 'Owner',
  email: 'owner@example.com',
  email_verified_at: '2026-12-01T00:00:00Z',
  status: 'active',
  is_platform_admin: false,
  two_factor_enabled: true,
  created_at: '2026-12-01T00:00:00Z',
  memberships: [
    {
      id: 'membership-owner',
      organization: { id: 'org-a', name: 'Alpha Pharmacy', status: 'active' },
      role: 'owner',
      permissions: ['inventory.view', 'inventory.publish', 'organization.manage'],
      branch_ids: null,
    },
  ],
}

function inventoryItem(overrides: Partial<InventoryItem>): InventoryItem {
  return {
    id: 'item-1',
    local_name: 'Matched item',
    sku: null,
    medicine: { id: 'med-1', label: 'Paracetamol 500 mg tablet' },
    product: null,
    match_status: 'confirmed',
    quantity: 12,
    unit: 'tablet',
    low_stock_threshold: 5,
    price: { amount: '3.50', currency: 'PHP' },
    availability_mode: 'quantity',
    availability: 'in_stock',
    is_published: false,
    freshness: 'fresh',
    last_stock_confirmed_at: '2026-12-20T08:00:00Z',
    not_in_latest_snapshot_at: null,
    created_at: null,
    updated_at: null,
    ...overrides,
  }
}

describe('InventoryListPage', () => {
  it('blocks publishing unmatched items and explains why', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })),
      http.get('*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory', () =>
        HttpResponse.json({
          data: [
            inventoryItem({ id: 'matched-1', local_name: 'Matched item' }),
            inventoryItem({
              id: 'unmatched-1',
              local_name: 'Unmatched item',
              medicine: null,
              match_status: 'unmatched',
            }),
          ],
          links: { first: null, last: null, prev: null, next: null },
          meta: {
            current_page: 1,
            from: 1,
            last_page: 1,
            per_page: 10,
            to: 2,
            total: 2,
          },
        }),
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/portal/organizations/org-a/branches/branch-1/inventory']}>
          <Routes>
            <Route
              path="/portal/organizations/:organizationId/branches/:branchId/inventory"
              element={<InventoryListPage />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const unmatchedCell = await screen.findByText('Unmatched item')
    const unmatchedRow = unmatchedCell.closest('tr')

    expect(unmatchedRow).not.toBeNull()
    expect(
      within(unmatchedRow as HTMLElement).getByText('Match first before publishing'),
    ).toBeInTheDocument()
    expect(
      within(unmatchedRow as HTMLElement).getByRole('button', { name: 'Publish' }),
    ).toBeDisabled()

    const matchedCell = screen.getByText('Matched item')
    const matchedRow = matchedCell.closest('tr') as HTMLElement
    expect(within(matchedRow).getByRole('button', { name: 'Publish' })).toBeEnabled()

    const user = userEvent.setup()
    await user.click(screen.getByLabelText('Select Unmatched item'))

    expect(
      screen.getByText('Some selected items are unmatched and cannot be published.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish selected' })).toBeDisabled()
  })

  it('waits for the server before showing adjusted stock and refreshes the list', async () => {
    let current = inventoryItem({
      id: 'item-adjust',
      local_name: 'Adjustable item',
      quantity: 10,
      freshness: 'unknown',
      last_stock_confirmed_at: null,
    })
    let listRequests = 0
    let adjustRequests = 0
    let resolveAdjust: (() => void) | null = null
    const idempotencyKeys: string[] = []

    server.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })),
      http.get('*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory', () => {
        listRequests += 1

        return HttpResponse.json({
          data: [current],
          links: { first: null, last: null, prev: null, next: null },
          meta: {
            current_page: 1,
            from: 1,
            last_page: 1,
            per_page: 10,
            to: 1,
            total: 1,
          },
        })
      }),
      http.post(
        '*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory/item-adjust/adjustments',
        async ({ request }) => {
          adjustRequests += 1
          idempotencyKeys.push(request.headers.get('Idempotency-Key') ?? '')

          await new Promise<void>((resolve) => {
            resolveAdjust = resolve
          })

          const updated = inventoryItem({
            id: 'item-adjust',
            local_name: 'Adjustable item',
            quantity: 15,
            freshness: 'fresh',
            last_stock_confirmed_at: '2026-12-21T09:00:00Z',
          })
          current = updated

          return HttpResponse.json(
            {
              data: {
                movement: {
                  id: 'movement-1',
                  type: 'receipt',
                  quantity_delta: 5,
                  quantity_after: 15,
                  reason: null,
                  created_at: '2026-12-21T09:00:00Z',
                },
                item: updated,
              },
            },
            { status: 201 },
          )
        },
      ),
    )

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/portal/organizations/org-a/branches/branch-1/inventory']}>
          <Routes>
            <Route
              path="/portal/organizations/:organizationId/branches/:branchId/inventory"
              element={<InventoryListPage />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    const row = (await screen.findByText('Adjustable item')).closest('tr') as HTMLElement
    expect(within(row).getByText('10 tablet')).toBeInTheDocument()
    expect(within(row).getByText('Not updated recently')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(within(row).getByRole('button', { name: 'Adjust stock: Adjustable item' }))

    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Quantity received'), '5')
    await user.click(within(dialog).getByRole('button', { name: 'Save adjustment' }))

    await waitFor(() => expect(adjustRequests).toBe(1))

    // No optimistic update: the list still shows the old quantity until the
    // server accepts the adjustment.
    expect(within(row).getByText('10 tablet')).toBeInTheDocument()
    expect(within(row).queryByText('15 tablet')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Saving…' })).toBeDisabled()

    await act(async () => {
      resolveAdjust?.()
    })

    expect(
      await screen.findByText(/Stock for Adjustable item updated to 15 tablet/),
    ).toBeInTheDocument()
    await waitFor(() => expect(within(row).getByText('15 tablet')).toBeInTheDocument())
    expect(within(row).getByText(/Updated/)).toBeInTheDocument()
    expect(listRequests).toBeGreaterThanOrEqual(2)
    expect(adjustRequests).toBe(1)
    expect(idempotencyKeys[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    )
  })
})
