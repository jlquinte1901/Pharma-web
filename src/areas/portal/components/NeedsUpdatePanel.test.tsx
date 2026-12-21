import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NeedsUpdatePanel } from '@/areas/portal/components/NeedsUpdatePanel'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import {
  buildAdjustmentResult,
  buildInventoryItem,
  buildMovement,
  buildPaginated,
  buildPortalBranch,
} from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const branchA = buildPortalBranch({ id: 'branch-a', name: 'Branch A' })
const branchB = buildPortalBranch({ id: 'branch-b', name: 'Branch B' })

const neverConfirmed = buildInventoryItem({
  id: 'item-never',
  local_name: 'Never confirmed item',
  last_stock_confirmed_at: null,
  freshness: 'unknown',
  quantity: 30,
  low_stock_threshold: 5,
})
const oldA = buildInventoryItem({
  id: 'item-old-a',
  local_name: 'Old A',
  last_stock_confirmed_at: '2026-12-10T08:00:00Z',
  freshness: 'overdue',
  quantity: 4,
  low_stock_threshold: 5,
})
const oldB = buildInventoryItem({
  id: 'item-old-b',
  local_name: 'Old B',
  last_stock_confirmed_at: '2026-12-12T08:00:00Z',
  freshness: 'overdue',
  quantity: 0,
  availability: 'out_of_stock',
  low_stock_threshold: 5,
})

function renderPanel(branches = [branchA, branchB]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <NeedsUpdatePanel organizationId="org-a" branches={branches} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function mockInventoryBuckets(
  buckets: Record<string, Record<string, InventoryItem[]>>,
  onRequest?: (url: URL) => void,
) {
  server.use(
    http.get(
      '*/api/v1/tenant/organizations/org-a/branches/:branchId/inventory',
      ({ request, params }) => {
        const url = new URL(request.url)
        const branchId = String(params.branchId)
        const freshness = url.searchParams.get('freshness') ?? ''
        onRequest?.(url)

        return HttpResponse.json(buildPaginated(buckets[branchId]?.[freshness] ?? []))
      },
    ),
  )
}

describe('NeedsUpdatePanel', () => {
  it('sorts stale items by staleness, filters by branch, and removes items after confirmation', async () => {
    const removed = new Set<string>()
    let listRequests = 0
    let confirmRequests = 0
    let resolveConfirm: (() => void) | null = null

    server.use(
      http.get(
        '*/api/v1/tenant/organizations/org-a/branches/:branchId/inventory',
        ({ request, params }) => {
          listRequests += 1
          const url = new URL(request.url)
          const branchId = String(params.branchId)
          const freshness = url.searchParams.get('freshness')
          const buckets: Record<string, Record<string, InventoryItem[]>> = {
            'branch-a': { overdue: [oldA], unknown: [neverConfirmed] },
            'branch-b': { overdue: [oldB], unknown: [] },
          }
          const rows = (buckets[branchId]?.[freshness ?? ''] ?? []).filter(
            (item) => !removed.has(item.id),
          )

          expect(url.searchParams.get('sort')).toBe('last_stock_confirmed_at')
          expect(url.searchParams.get('per_page')).toBe('100')

          return HttpResponse.json(buildPaginated(rows))
        },
      ),
      http.post(
        '*/api/v1/tenant/organizations/org-a/branches/branch-a/inventory/item-never/confirm-stock',
        async () => {
          confirmRequests += 1

          await new Promise<void>((resolve) => {
            resolveConfirm = resolve
          })

          removed.add('item-never')

          return HttpResponse.json({
            data: buildAdjustmentResult({
              movement: buildMovement({
                type: 'confirmation',
                quantity_delta: 0,
                quantity_after: 30,
                reason: 'Stock confirmed',
              }),
              item: {
                ...neverConfirmed,
                freshness: 'fresh',
                last_stock_confirmed_at: '2026-12-21T09:00:00Z',
              },
            }),
          })
        },
      ),
    )

    renderPanel()
    const user = userEvent.setup()

    expect(await screen.findByText('Never confirmed item')).toBeInTheDocument()
    expect(await screen.findByText('Old B')).toBeInTheDocument()

    const list = screen.getByRole('list', { name: 'Items that need a stock update' })
    let rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent('Never confirmed item')
    expect(rows[0]).toHaveTextContent('Never confirmed')
    expect(rows[1]).toHaveTextContent('Old A')
    expect(rows[2]).toHaveTextContent('Old B')
    expect(rows[1]).toHaveTextContent('Low stock')
    expect(rows[0]).not.toHaveTextContent('Low stock')
    expect(
      screen.getByText('3 items need an update · 1 never confirmed · 2 overdue'),
    ).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Filter needs update by branch'), 'branch-b')
    rows = within(list).getAllByRole('listitem')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('Old B')
    expect(
      screen.getByText('1 item needs an update · 0 never confirmed · 1 overdue'),
    ).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Filter needs update by branch'), 'all')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)

    const requestsBefore = listRequests
    const neverRow = screen.getByText('Never confirmed item').closest('li') as HTMLElement
    const confirmButton = within(neverRow).getByRole('button', { name: 'Confirm still accurate' })

    fireEvent.click(confirmButton)

    await waitFor(() => expect(confirmRequests).toBe(1))
    expect(within(neverRow).getByRole('button', { name: 'Confirming…' })).toBeDisabled()
    // No optimistic removal: the row stays until the server confirms.
    expect(screen.getByText('Never confirmed item')).toBeInTheDocument()

    resolveConfirm?.()

    expect(
      await screen.findByText(/Confirmed Never confirmed item at Branch A/),
    ).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Never confirmed item')).not.toBeInTheDocument())
    expect(listRequests).toBeGreaterThan(requestsBefore)
    expect(confirmRequests).toBe(1)
    expect(
      screen.getByText('2 items need an update · 0 never confirmed · 2 overdue'),
    ).toBeInTheDocument()
  })

  it('shows an up-to-date empty state when nothing needs confirmation', async () => {
    mockInventoryBuckets({ 'branch-a': { overdue: [], unknown: [] }, 'branch-b': {} })

    renderPanel()

    expect(await screen.findByText('Everything is up to date')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirm still accurate' })).not.toBeInTheDocument()
  })

  it('shows an error state with retry when stale items cannot be loaded', async () => {
    server.use(
      http.get('*/api/v1/tenant/organizations/org-a/branches/:branchId/inventory', () =>
        HttpResponse.json({ message: 'Inventory unavailable.' }, { status: 500 }),
      ),
    )

    renderPanel()

    expect(
      await screen.findByRole('heading', { name: 'We could not load items that need an update' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Inventory unavailable.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument()
  })
})
