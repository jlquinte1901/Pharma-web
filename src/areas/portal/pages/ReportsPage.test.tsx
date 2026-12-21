import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ReportsPage } from '@/areas/portal/pages/ReportsPage'
import {
  buildImportRecord,
  buildInventoryItem,
  buildPaginated,
  buildPortalBranch,
} from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const ownerMe = {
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
      permissions: ['inventory.view', 'reports.view', 'audit.view', 'inventory.import'],
      branch_ids: null,
    },
  ],
}

const staffMe = {
  ...ownerMe,
  id: 'user-staff',
  name: 'Staff',
  email: 'staff@example.com',
  memberships: [
    {
      id: 'membership-staff',
      organization: { id: 'org-a', name: 'Alpha Pharmacy', status: 'active' },
      role: 'staff',
      permissions: ['inventory.view', 'inventory.adjust'],
      branch_ids: ['branch-1'],
    },
  ],
}

const ORG_API = '*/api/v1/tenant/organizations/org-a'
const branchOne = buildPortalBranch({ id: 'branch-1', name: 'Branch One' })
const branchTwo = buildPortalBranch({ id: 'branch-2', name: 'Branch Two' })

const lowItem = {
  ...buildInventoryItem({
    id: 'item-low',
    local_name: 'Low Paracetamol',
    quantity: 2,
    low_stock_threshold: 5,
    availability: 'low',
    freshness: 'fresh',
  }),
  branch: { id: 'branch-1', name: 'Branch One' },
}
const staleItem = {
  ...buildInventoryItem({
    id: 'item-stale',
    local_name: 'Stale Ibuprofen',
    freshness: 'overdue',
    last_stock_confirmed_at: '2026-12-10T08:00:00Z',
  }),
  branch: { id: 'branch-2', name: 'Branch Two' },
}
const movement = {
  id: 'mov-1',
  type: 'sale_adjustment',
  quantity_delta: -2,
  quantity_after: 8,
  reason: 'Dispensed',
  item: { id: 'item-1', local_name: 'Moved Paracetamol' },
  branch: { id: 'branch-1', name: 'Branch One' },
  user: { id: 'user-jane', name: 'Jane Staff', email: 'jane@example.com' },
  created_at: '2026-12-21T01:00:00Z',
}
const activityEntry = {
  id: 'log-1',
  action: 'inventory.adjusted',
  actor: { id: 'user-jane', name: 'Jane Staff', email: 'jane@example.com' },
  subject_type: 'InventoryItem',
  subject_id: 'item-1',
  before: { quantity: 10 },
  after: { quantity: 8 },
  ip_address: null,
  user_agent: null,
  created_at: '2026-12-21T01:00:00Z',
}

function renderReports(me = ownerMe) {
  server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })))

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/organizations/org-a/reports']}>
        <Routes>
          <Route path="/portal/organizations/:organizationId/reports" element={<ReportsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ReportsPage', () => {
  it('shows totals, low stock, stale items, movements, import summaries, staff activity, and applies filters', async () => {
    const requests: URL[] = []

    server.use(
      http.get(`${ORG_API}/branches`, () => HttpResponse.json({ data: [branchOne, branchTwo] })),
      http.get(`${ORG_API}/reports/summary`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json({
          data: {
            items: 123,
            published_items: 100,
            low_stock_items: 4,
            out_of_stock_items: 3,
            stale_items: 20,
            branches: 2,
            members: 5,
            pending_invitations: 2,
            movements_today: 7,
            generated_at: '2026-12-21T03:00:00Z',
          },
        })
      }),
      http.get(`${ORG_API}/reports/low-stock`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(buildPaginated([lowItem], { total: 4, per_page: 5 }))
      }),
      http.get(`${ORG_API}/reports/stale-items`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(buildPaginated([staleItem], { total: 20, per_page: 5 }))
      }),
      http.get(`${ORG_API}/reports/movements`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(buildPaginated([movement], { per_page: 10 }))
      }),
      http.get(`${ORG_API}/reports/staff-activity`, ({ request }) => {
        requests.push(new URL(request.url))
        return HttpResponse.json(buildPaginated([activityEntry], { per_page: 10 }))
      }),
      http.get(`${ORG_API}/branches/:branchId/imports`, ({ params }) => {
        return HttpResponse.json(
          buildPaginated([
            buildImportRecord({
              id: `imp-${String(params.branchId)}`,
              original_filename: `${String(params.branchId)}-stock.csv`,
              status: 'completed',
              completed_at: '2026-12-21T02:00:00Z',
            }),
          ]),
        )
      }),
    )

    renderReports()
    const user = userEvent.setup()

    expect(await screen.findByText('123')).toBeInTheDocument()
    expect(screen.getByText('Pending invites')).toBeInTheDocument()
    expect(screen.getByText('20')).toBeInTheDocument()
    expect(await screen.findByText('Low Paracetamol')).toBeInTheDocument()
    expect(await screen.findByText('Stale Ibuprofen')).toBeInTheDocument()
    expect(await screen.findByText('Moved Paracetamol')).toBeInTheDocument()
    expect(await screen.findAllByText('Jane Staff')).not.toHaveLength(0)
    expect(await screen.findByText(/branch-1-stock\.csv · completed/)).toBeInTheDocument()
    expect(screen.getAllByText('Low stock').length).toBeGreaterThanOrEqual(2)

    const initialSummary = requests.find((url) => url.pathname.endsWith('/reports/summary'))
    expect(initialSummary?.searchParams.get('branch_id')).toBeNull()

    await user.selectOptions(screen.getByLabelText('Branch'), 'branch-2')
    await waitFor(() => {
      const latestSummary = [...requests]
        .reverse()
        .find((url) => url.pathname.endsWith('/reports/summary'))
      expect(latestSummary?.searchParams.get('branch_id')).toBe('branch-2')
    })

    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2026-12-21' } })

    await waitFor(() => {
      const latestMovements = [...requests]
        .reverse()
        .find((url) => url.pathname.endsWith('/reports/movements'))
      expect(latestMovements?.searchParams.get('branch_id')).toBe('branch-2')
      expect(latestMovements?.searchParams.get('from')).toBe('2026-12-01')
      expect(latestMovements?.searchParams.get('to')).toBe('2026-12-21')

      const latestActivity = [...requests]
        .reverse()
        .find((url) => url.pathname.endsWith('/reports/staff-activity'))
      expect(latestActivity?.searchParams.get('from')).toBe('2026-12-01')
      expect(latestActivity?.searchParams.get('to')).toBe('2026-12-21')
      expect(latestActivity?.searchParams.get('branch_id')).toBeNull()
    })

    // CSV export wiring.
    const originalCreate = URL.createObjectURL
    const originalRevoke = URL.revokeObjectURL
    const createObjectURL = vi.fn(() => 'blob:test')
    const revokeObjectURL = vi.fn()
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = revokeObjectURL
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined)

    try {
      await user.click(screen.getByRole('button', { name: 'Export movements CSV' }))
      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
    } finally {
      clickSpy.mockRestore()
      URL.createObjectURL = originalCreate
      URL.revokeObjectURL = originalRevoke
    }
  })

  it('renders a clean forbidden state for staff accounts without calling report APIs', async () => {
    let reportRequests = 0

    server.use(
      http.get(`${ORG_API}/branches`, () => HttpResponse.json({ data: [branchOne] })),
      http.get(`${ORG_API}/reports/*`, () => {
        reportRequests += 1
        return HttpResponse.json({ data: {} })
      }),
    )

    renderReports(staffMe)

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Reports are available to pharmacy owners only/i)).toBeInTheDocument()
    expect(reportRequests).toBe(0)
  })
})
