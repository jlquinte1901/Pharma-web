import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { WorkspaceEntryPage } from '@/areas/portal/pages/WorkspaceEntryPage'
import { server } from '@/test/msw/server'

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

describe('WorkspaceEntryPage', () => {
  it('sends /portal to the organization needs-update dashboard', async () => {
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })))
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/portal']}>
          <Routes>
            <Route path="/portal" element={<WorkspaceEntryPage />} />
            <Route
              path="/portal/organizations/:organizationId/dashboard"
              element={<p>Needs update dashboard route</p>}
            />
            <Route path="/portal/login" element={<p>Login route</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByText('Needs update dashboard route')).toBeInTheDocument()
  })
})
