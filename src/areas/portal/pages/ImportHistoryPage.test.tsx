import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ImportHistoryPage } from '@/areas/portal/pages/ImportHistoryPage'
import {
  buildImportRecord,
  buildImportTemplate,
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
      permissions: ['inventory.view', 'inventory.import', 'reports.view'],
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

const BRANCHES_URL = '*/api/v1/tenant/organizations/org-a/branches'
const IMPORTS_URL = '*/api/v1/tenant/organizations/org-a/branches/branch-1/imports'
const TEMPLATES_URL = '*/api/v1/tenant/organizations/org-a/branches/branch-1/import-templates'

function renderHistory(me = ownerMe) {
  server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })))

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/organizations/org-a/branches/branch-1/imports']}>
        <Routes>
          <Route
            path="/portal/organizations/:organizationId/branches/:branchId/imports"
            element={<ImportHistoryPage />}
          />
          <Route
            path="/portal/organizations/:organizationId/branches/:branchId/imports/new"
            element={<p>New import route</p>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ImportHistoryPage', () => {
  it('lists import history, filters by status, and deletes templates', async () => {
    const requestedUrls: URL[] = []
    let templates = [buildImportTemplate()]

    server.use(
      http.get(BRANCHES_URL, () =>
        HttpResponse.json({ data: [buildPortalBranch({ id: 'branch-1' })] }),
      ),
      http.get(IMPORTS_URL, ({ request }) => {
        const url = new URL(request.url)
        requestedUrls.push(url)
        const status = url.searchParams.get('status')

        if (status === 'completed') {
          return HttpResponse.json(
            buildPaginated([
              buildImportRecord({
                id: 'import-done',
                original_filename: 'completed-stock.csv',
                status: 'completed',
                completed_at: '2026-12-21T01:00:00Z',
              }),
            ]),
          )
        }

        return HttpResponse.json(
          buildPaginated([
            buildImportRecord({ id: 'import-1', original_filename: 'stock-December.csv' }),
            buildImportRecord({
              id: 'import-2',
              original_filename: 'old.csv',
              status: 'failed',
              failure_message: 'Unreadable file.',
            }),
          ]),
        )
      }),
      http.get(TEMPLATES_URL, () => HttpResponse.json({ data: templates })),
      http.delete(`${TEMPLATES_URL}/:templateId`, ({ params }) => {
        templates = templates.filter((template) => template.id !== params.templateId)
        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderHistory()
    const user = userEvent.setup()

    expect(await screen.findByText('stock-December.csv')).toBeInTheDocument()
    expect(screen.getByText('old.csv')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Imports' })).toBeInTheDocument()
    expect(await screen.findByText('Monthly stock count')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /stock-December\.csv/i })).toHaveAttribute(
      'href',
      '/portal/organizations/org-a/branches/branch-1/imports/import-1',
    )
    expect(requestedUrls[0].searchParams.get('page')).toBe('1')
    expect(requestedUrls[0].searchParams.get('per_page')).toBe('10')

    await user.selectOptions(screen.getByLabelText('Status'), 'completed')
    expect(await screen.findByText('completed-stock.csv')).toBeInTheDocument()
    expect(requestedUrls[requestedUrls.length - 1].searchParams.get('status')).toBe('completed')

    await user.click(screen.getByRole('button', { name: 'Delete template Monthly stock count' }))
    expect(await screen.findByText('Deleted template “Monthly stock count”.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Monthly stock count')).not.toBeInTheDocument())
    expect(screen.getByText(/No saved templates for this branch yet/i)).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'New import' }))
    expect(await screen.findByText('New import route')).toBeInTheDocument()
  })

  it('blocks staff without the inventory.import permission', async () => {
    let importRequests = 0

    server.use(
      http.get(BRANCHES_URL, () =>
        HttpResponse.json({ data: [buildPortalBranch({ id: 'branch-1' })] }),
      ),
      http.get(IMPORTS_URL, () => {
        importRequests += 1
        return HttpResponse.json(buildPaginated([]))
      }),
    )

    renderHistory(staffMe)

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument()
    expect(importRequests).toBe(0)
    expect(screen.queryByRole('link', { name: 'New import' })).not.toBeInTheDocument()
  })
})
