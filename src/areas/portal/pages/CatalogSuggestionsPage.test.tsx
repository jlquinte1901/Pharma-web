import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CatalogSuggestionsPage } from '@/areas/portal/pages/CatalogSuggestionsPage'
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
      permissions: ['inventory.view', 'reports.view'],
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

const SUGGESTIONS_URL = '*/api/v1/tenant/organizations/org-a/catalog/suggestions'

function renderCatalog(me = ownerMe) {
  server.use(http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })))
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/organizations/org-a/catalog-suggestions']}>
        <Routes>
          <Route
            path="/portal/organizations/:organizationId/catalog-suggestions"
            element={<CatalogSuggestionsPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CatalogSuggestionsPage', () => {
  it('submits a suggestion, shows it in the status list, and filters by status', async () => {
    let suggestions = [
      {
        id: 'suggestion-old',
        proposed_data: {
          proposed_name: 'Ascorbic Acid',
          strength: '500 mg',
          dosage_form: 'tablet',
          brand: 'Cecon',
          notes: null,
        },
        status: 'approved',
        submitted_by: { id: 'user-owner', name: 'Owner', email: 'owner@example.com' },
        resolved_to_medicine: {
          medicine_id: 'med-ascorbic',
          label: 'Ascorbic Acid 500 mg tablet',
          generic_name: 'Ascorbic Acid',
          strength: '500 mg',
          dosage_form: 'tablet',
        },
        created_at: '2026-12-20T00:00:00Z',
        updated_at: '2026-12-20T01:00:00Z',
      },
    ]
    const posts: unknown[] = []
    const requests: URL[] = []

    server.use(
      http.get(SUGGESTIONS_URL, ({ request }) => {
        const url = new URL(request.url)
        requests.push(url)
        const status = url.searchParams.get('status')
        const filtered = status
          ? suggestions.filter((suggestion) => suggestion.status === status)
          : suggestions
        return HttpResponse.json(buildPaginated(filtered, { per_page: 10 }))
      }),
      http.post(SUGGESTIONS_URL, async ({ request }) => {
        const body = (await request.json()) as {
          proposed_name: string
          strength: string
          dosage_form: string
          brand: string | null
          notes: string | null
        }
        posts.push(body)
        const created = {
          id: 'suggestion-new',
          proposed_data: body,
          status: 'pending',
          submitted_by: { id: 'user-owner', name: 'Owner', email: 'owner@example.com' },
          resolved_to_medicine: null,
          created_at: '2026-12-21T00:00:00Z',
          updated_at: null,
        }
        suggestions = [created, ...suggestions]
        return HttpResponse.json({ data: created }, { status: 201 })
      }),
    )

    renderCatalog()
    const user = userEvent.setup()

    expect(await screen.findByText(/Ascorbic Acid · 500 mg · tablet/)).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Catalog suggestions' })
    expect(within(list).getByText('Approved')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Medicine / generic name'), 'Zinc')
    await user.type(screen.getByLabelText('Strength'), '50 mg')
    await user.type(screen.getByLabelText('Dosage form'), 'tablet')
    await user.type(screen.getByLabelText('Brand (optional)'), 'Brand X')
    await user.type(screen.getByLabelText('Notes (optional)'), 'For deficiency')
    await user.click(screen.getByRole('button', { name: 'Submit suggestion' }))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toEqual({
      proposed_name: 'Zinc',
      strength: '50 mg',
      dosage_form: 'tablet',
      brand: 'Brand X',
      notes: 'For deficiency',
    })
    expect(await screen.findByText(/Suggestion for “Zinc” submitted/)).toBeInTheDocument()
    expect(await screen.findByText(/Zinc · 50 mg · tablet/)).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Catalog suggestions' })).getByText('Pending review'),
    ).toBeInTheDocument()

    // Required fields are validated client-side.
    await user.click(screen.getByRole('button', { name: 'Submit suggestion' }))
    expect(
      await screen.findByText('Medicine name, strength, and dosage form are required.'),
    ).toBeInTheDocument()
    expect(posts).toHaveLength(1)

    await user.selectOptions(screen.getByLabelText('Status'), 'pending')
    await waitFor(() => {
      const latest = requests[requests.length - 1]
      expect(latest.searchParams.get('status')).toBe('pending')
    })
    await waitFor(() =>
      expect(screen.queryByText(/Ascorbic Acid · 500 mg · tablet/)).not.toBeInTheDocument(),
    )
    expect(screen.getByText(/Zinc · 50 mg · tablet/)).toBeInTheDocument()
  })

  it('blocks staff from catalog suggestions', async () => {
    let suggestionRequests = 0

    server.use(
      http.get(SUGGESTIONS_URL, () => {
        suggestionRequests += 1
        return HttpResponse.json(buildPaginated([]))
      }),
    )

    renderCatalog(staffMe)

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Catalog suggestions are available to pharmacy owners only/i),
    ).toBeInTheDocument()
    expect(suggestionRequests).toBe(0)
  })
})
