import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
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
})
