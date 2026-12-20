import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/msw/server'
import { RequireAuth, RequireOrgMembership, RequireTwoFactor } from '@/shared/domain/session/guards'
import type { Me } from '@/shared/domain/session/model/types'

const ownerMe: Me = {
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
      permissions: ['inventory.view', 'staff.manage', 'reports.view'],
      branch_ids: null,
    },
  ],
}

const staffMe: Me = {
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

function mockMe(me: Me | null, status = 200) {
  server.use(
    http.get('*/api/v1/auth/me', () =>
      me
        ? HttpResponse.json({ data: me })
        : HttpResponse.json({ message: 'Unauthenticated.', code: 'unauthenticated' }, { status }),
    ),
  )
}

function renderRouter(initialPath: string, routes: Parameters<typeof createMemoryRouter>[0]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] })

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  return router
}

describe('session guards', () => {
  it('redirects unauthenticated visitors to the portal login with a return path', async () => {
    mockMe(null, 401)

    const router = renderRouter('/portal', [
      {
        path: '/portal',
        element: <RequireAuth />,
        children: [{ index: true, element: <p>Portal home</p> }],
      },
      { path: '/portal/login', element: <p>Login route</p> },
    ])

    expect(await screen.findByText('Login route')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/portal/login')
    expect(router.state.location.search).toContain('redirect=%2Fportal')
  })

  it('forces an owner without 2FA to the security setup screen', async () => {
    mockMe({ ...ownerMe, two_factor_enabled: false })

    const router = renderRouter('/portal', [
      {
        path: '/portal',
        element: <RequireAuth />,
        children: [
          {
            element: <RequireTwoFactor />,
            children: [{ index: true, element: <p>Portal home</p> }],
          },
        ],
      },
      { path: '/portal/security/two-factor', element: <p>Security setup</p> },
    ])

    expect(await screen.findByText('Security setup')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/portal/security/two-factor')
    expect(router.state.location.search).toBe('?required=1')
  })

  it('forbids cross-organization access', async () => {
    mockMe(ownerMe)

    const router = renderRouter('/portal/organizations/org-b/branches/branch-x', [
      {
        path: '/portal/organizations/:organizationId/branches/:branchId',
        element: <RequireOrgMembership />,
        children: [{ index: true, element: <p>Allowed branch</p> }],
      },
      { path: '/forbidden', element: <p>Forbidden page</p> },
    ])

    expect(await screen.findByText('Forbidden page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/forbidden')
  })

  it('forbids staff from opening an unassigned branch', async () => {
    mockMe(staffMe)

    const router = renderRouter('/portal/organizations/org-a/branches/branch-2', [
      {
        path: '/portal/organizations/:organizationId/branches/:branchId',
        element: <RequireOrgMembership />,
        children: [{ index: true, element: <p>Allowed branch</p> }],
      },
      { path: '/forbidden', element: <p>Forbidden page</p> },
    ])

    expect(await screen.findByText('Forbidden page')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/forbidden')
  })

  it('allows staff into an assigned branch', async () => {
    mockMe(staffMe)

    renderRouter('/portal/organizations/org-a/branches/branch-1', [
      {
        path: '/portal/organizations/:organizationId/branches/:branchId',
        element: <RequireOrgMembership />,
        children: [{ index: true, element: <p>Allowed branch</p> }],
      },
      { path: '/forbidden', element: <p>Forbidden page</p> },
    ])

    expect(await screen.findByText('Allowed branch')).toBeInTheDocument()
  })
})
