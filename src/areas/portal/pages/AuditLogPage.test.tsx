import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuditLogPage } from '@/areas/portal/pages/AuditLogPage'
import { buildPaginated } from '@/test/fixtures/portal'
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
      permissions: ['inventory.view', 'audit.view', 'reports.view'],
      branch_ids: null,
    },
  ],
}

const staffMe = {
  ...ownerMe,
  id: 'user-staff',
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

const AUDIT_URL = '*/api/v1/tenant/organizations/org-a/audit-logs'

function renderAudit(me = ownerMe) {
  server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })))
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/organizations/org-a/audit-logs']}>
        <Routes>
          <Route
            path="/portal/organizations/:organizationId/audit-logs"
            element={<AuditLogPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AuditLogPage', () => {
  it('renders audit entries as plain text and filters by action', async () => {
    const requests: URL[] = []
    const entries = [
      {
        id: 'log-1',
        action: 'inventory.adjusted',
        actor: { id: 'user-jane', name: 'Jane Staff', email: 'jane@example.com' },
        subject_type: 'InventoryItem',
        subject_id: 'item-1',
        before: { quantity: 10 },
        after: { quantity: 8, note: '<script>alert(1)</script>', local_name: '=cmd|calc' },
        ip_address: '127.0.0.1',
        user_agent: 'test-agent',
        created_at: '2026-12-21T01:00:00Z',
      },
      {
        id: 'log-2',
        action: 'import.completed',
        actor: null,
        subject_type: 'InventoryImport',
        subject_id: 'import-1',
        before: null,
        after: { create: 2, update: 1 },
        ip_address: null,
        user_agent: null,
        created_at: '2026-12-21T02:00:00Z',
      },
    ]

    server.use(
      http.get(AUDIT_URL, ({ request }) => {
        const url = new URL(request.url)
        requests.push(url)
        const action = url.searchParams.get('action')
        const filtered = action ? entries.filter((entry) => entry.action.includes(action)) : entries
        return HttpResponse.json(buildPaginated(filtered, { per_page: 10 }))
      }),
    )

    renderAudit()
    const user = userEvent.setup()

    expect(await screen.findByText('Stock adjusted')).toBeInTheDocument()
    expect(screen.getByText('Import completed')).toBeInTheDocument()
    expect(screen.getByText('Jane Staff')).toBeInTheDocument()
    expect(screen.getByText('System')).toBeInTheDocument()

    // Values are rendered as escaped text, never as HTML.
    expect(
      screen.getByText((content) => content.includes('<script>alert(1)</script>')),
    ).toBeInTheDocument()
    expect(document.querySelectorAll('script')).toHaveLength(0)

    await user.type(screen.getByLabelText('Action contains'), 'inventory')
    await waitFor(() => {
      const latest = requests[requests.length - 1]
      expect(latest.searchParams.get('action')).toBe('inventory')
    })
    await waitFor(() => expect(screen.queryByText('Import completed')).not.toBeInTheDocument())
    expect(screen.getByText('Stock adjusted')).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Export audit CSV' })).toBeEnabled()
  })

  it('blocks staff from the audit log without calling the endpoint', async () => {
    let auditRequests = 0

    server.use(
      http.get(AUDIT_URL, () => {
        auditRequests += 1
        return HttpResponse.json(buildPaginated([]))
      }),
    )

    renderAudit(staffMe)

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/audit log is only available to pharmacy owners/i)).toBeInTheDocument()
    expect(auditRequests).toBe(0)
  })
})
