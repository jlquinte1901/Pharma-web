import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ImportWizardPage } from '@/areas/portal/pages/ImportWizardPage'
import type { ImportRecord } from '@/areas/portal/model/imports/types'
import {
  buildImportRecord,
  buildImportRow,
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

const BASE = '/portal/organizations/org-a/branches/branch-1'
const API_BASE = '*/api/v1/tenant/organizations/org-a/branches/branch-1'
const TEMPLATES_URL = `${API_BASE}/import-templates`

function renderWizard(initialPath: string) {
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: ownerMe })),
    http.get('*/api/v1/tenant/organizations/org-a/branches', () =>
      HttpResponse.json({
        data: [buildPortalBranch({ id: 'branch-1', name: 'Demo Pharmacy - Downtown' })],
      }),
    ),
  )

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route
            path="/portal/organizations/:organizationId/branches/:branchId/imports/new"
            element={<ImportWizardPage />}
          />
          <Route
            path="/portal/organizations/:organizationId/branches/:branchId/imports/:importId"
            element={<ImportWizardPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ImportWizardPage', () => {
  it('validates uploads, polls parsing, prefills a saved template, and saves/applies mapping', async () => {
    const uploads: Array<{ fileName: string; mode: string }> = []
    const savedTemplates: Array<{ name: string; mapping: Record<string, number> }> = []
    const appliedMappings: Array<Record<string, number>> = []
    let templates = [
      buildImportTemplate({
        id: 'tpl-1',
        name: 'Monthly stock count',
        column_mapping: { local_name: 1, quantity: 0, unit: 2 },
      }),
    ]
    let detailGets = 0

    const headerRow = buildImportRow({
      id: 'row-header',
      raw_data: { Qty: '10', 'Medicine Name': 'Paracetamol 500 mg tablet', Unit: 'tablet' },
      normalized_data: null,
    })

    server.use(
      http.get(TEMPLATES_URL, () => HttpResponse.json({ data: templates })),
      http.post(TEMPLATES_URL, async ({ request }) => {
        const body = (await request.json()) as { name: string; mapping: Record<string, number> }
        savedTemplates.push(body)
        const created = buildImportTemplate({
          id: 'tpl-2',
          name: body.name,
          column_mapping: body.mapping,
        })
        templates = [created, ...templates]
        return HttpResponse.json({ data: created }, { status: 201 })
      }),
      http.post(`${API_BASE}/imports`, async ({ request }) => {
        // Read the multipart body as text; request.formData() hits an undici/jsdom
        // File type mismatch on Linux Node 24 runners.
        const body = await request.text()
        const fileName = /name="file"; filename="([^"]*)"/i.exec(body)?.[1] ?? ''
        const mode = /name="mode"\r?\n\r?\n([^\r\n]+)/i.exec(body)?.[1]?.trim() ?? ''
        uploads.push({ fileName, mode })
        return HttpResponse.json(
          { data: buildImportRecord({ id: 'import-new', status: 'uploaded' }) },
          { status: 201 },
        )
      }),
      http.get(`${API_BASE}/imports/import-new`, () => {
        detailGets += 1
        const status = detailGets >= 2 ? 'previewed' : 'parsing'
        return HttpResponse.json({
          data: buildImportRecord({ id: 'import-new', status, original_filename: 'stock.csv' }),
        })
      }),
      http.patch(`${API_BASE}/imports/import-new/mapping`, async ({ request }) => {
        const body = (await request.json()) as { mapping: Record<string, number> }
        appliedMappings.push(body.mapping)
        return HttpResponse.json({
          data: buildImportRecord({
            id: 'import-new',
            status: 'previewed',
            column_mapping: body.mapping,
          }),
        })
      }),
      http.get(`${API_BASE}/imports/import-new/rows`, ({ request }) => {
        const url = new URL(request.url)
        const matchStatus = url.searchParams.get('match_status')

        if (matchStatus === 'suggested') {
          return HttpResponse.json(
            buildPaginated([buildImportRow({ id: 'row-1' })], { per_page: 1 }),
          )
        }

        if (matchStatus === 'unmatched') {
          return HttpResponse.json(buildPaginated([], { per_page: 1 }))
        }

        if (url.searchParams.get('per_page') === '1') {
          return HttpResponse.json(buildPaginated([headerRow], { per_page: 1 }))
        }

        return HttpResponse.json(
          buildPaginated([buildImportRow({ id: 'row-1' })], { per_page: 10 }),
        )
      }),
    )

    renderWizard(`${BASE}/imports/new`)
    const user = userEvent.setup({ applyAccept: false })

    expect(
      await screen.findByRole('heading', {
        name: 'Upload a stock file for Demo Pharmacy - Downtown',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Items missing from this file will be flagged as “not in latest snapshot”, not deleted\./,
      ),
    ).toBeInTheDocument()

    const fileInput = screen.getByLabelText('Stock file')
    await user.upload(fileInput, new File(['bad'], 'stock.pdf', { type: 'application/pdf' }))
    expect(await screen.findByText(/Unsupported file type/i)).toBeInTheDocument()
    expect(uploads).toHaveLength(0)

    await user.upload(
      fileInput,
      new File(['Qty,Medicine Name,Unit\n10,Paracetamol,tablet'], 'stock.csv', {
        type: 'text/csv',
      }),
    )
    expect(screen.queryByText(/Unsupported file type/i)).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Saved mapping template (optional)'), 'tpl-1')
    await user.click(screen.getByRole('button', { name: /Upload and parse/i }))

    await waitFor(() => expect(uploads).toHaveLength(1))
    expect(uploads[0].mode).toBe('snapshot')
    // jsdom serializes its File as "blob"; Node runners may keep the real name.
    expect(uploads[0].fileName.length).toBeGreaterThan(0)

    // Polling moves from parsing (step 2) to mapping (step 3) after the server reports previewed.
    expect(
      await screen.findByRole('heading', { name: 'Column mapping' }, { timeout: 10000 }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(
        /Loaded column mapping from “Monthly stock count” \(chosen at upload\)\./,
      ),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Item / medicine name')).toHaveValue('1')
    expect(screen.getByLabelText('Quantity on hand')).toHaveValue('0')
    expect(screen.getByLabelText('Unit (tablet, capsule, box…)')).toHaveValue('2')

    await user.type(screen.getByLabelText('Save this mapping as a template'), 'Delivery template')
    await user.click(screen.getByRole('button', { name: 'Save template' }))
    expect(
      await screen.findByText('Saved template “Delivery template” for this branch.'),
    ).toBeInTheDocument()
    expect(savedTemplates).toEqual([
      {
        name: 'Delivery template',
        mapping: { local_name: 1, quantity: 0, unit: 2 },
      },
    ])

    await user.click(screen.getByRole('button', { name: 'Apply mapping & preview' }))
    expect(await screen.findByRole('heading', { name: 'Preview' })).toBeInTheDocument()
    expect(appliedMappings).toEqual([{ local_name: 1, quantity: 0, unit: 2 }])
    expect(screen.getByText(/Items missing from this file will be flagged/i)).toBeInTheDocument()
  }, 20000)

  it('reviews matches explicitly, allows skipping, and handles duplicate approval with force', async () => {
    const confirmed = new Set<string>()
    const matchRequests: Array<{ rowId: string; body: unknown }> = []
    const approveRequests: unknown[] = []
    let record: ImportRecord = buildImportRecord({
      id: 'import-2',
      total_rows: 4,
      counts: { create: 2, update: 1, skip: 0, reject: 1 },
    })

    const rowSuggested = buildImportRow({
      id: 'row-suggested',
      row_number: 2,
      action: 'create',
      match_status: 'suggested',
      match_candidates: [{ medicine_id: 'med-paracetamol', label: 'Paracetamol tablet' }],
    })
    const rowUnmatched = buildImportRow({
      id: 'row-unmatched',
      row_number: 3,
      action: 'update',
      match_status: 'unmatched',
      match_candidates: [],
      normalized_data: {
        local_name: 'Ibuprofen 200 mg tablet',
        quantity: 5,
        unit: 'tablet',
        strength: '200 mg',
        dosage_form: 'tablet',
      },
    })
    const rowSkip = buildImportRow({
      id: 'row-skip',
      row_number: 4,
      action: 'create',
      match_status: 'unmatched',
      match_candidates: [],
      normalized_data: {
        local_name: 'Cetirizine 10 mg tablet',
        quantity: 8,
        unit: 'tablet',
        strength: '10 mg',
        dosage_form: 'tablet',
      },
    })
    const rowRejected = buildImportRow({
      id: 'row-rejected',
      row_number: 5,
      action: 'reject',
      match_status: 'unmatched',
      match_candidates: [],
      error_code: 'invalid_quantity',
      error_message: 'Quantity must be non-negative.',
    })

    server.use(
      http.get(TEMPLATES_URL, () => HttpResponse.json({ data: [] })),
      http.get(`${API_BASE}/imports/import-2`, () => HttpResponse.json({ data: record })),
      http.get(`${API_BASE}/imports/import-2/rows`, ({ request }) => {
        const url = new URL(request.url)
        const matchStatus = url.searchParams.get('match_status')

        if (matchStatus === 'suggested') {
          return HttpResponse.json(
            buildPaginated(confirmed.has('row-suggested') ? [] : [rowSuggested], { per_page: 1 }),
          )
        }

        if (matchStatus === 'unmatched') {
          return HttpResponse.json(
            buildPaginated(
              [rowUnmatched, rowSkip].filter((row) => !confirmed.has(row.id)),
              { per_page: 1 },
            ),
          )
        }

        const action = url.searchParams.get('action')
        const rows = [rowSuggested, rowUnmatched, rowSkip, rowRejected].filter(
          (row) => !action || row.action === action,
        )
        return HttpResponse.json(buildPaginated(rows, { per_page: 10 }))
      }),
      http.patch(`${API_BASE}/imports/import-2/rows/:rowId/match`, async ({ request, params }) => {
        const rowId = String(params.rowId)
        const body = await request.json()
        matchRequests.push({ rowId, body })
        confirmed.add(rowId)
        const medicineId = (body as { medicine_id: string }).medicine_id
        return HttpResponse.json({
          data: buildImportRow({
            id: rowId,
            match_status: 'confirmed',
            medicine: {
              id: medicineId,
              generic_name: medicineId === 'med-ibu' ? 'Ibuprofen' : 'Paracetamol',
              dosage_form: 'tablet',
            },
          }),
        })
      }),
      http.get('*/api/v1/tenant/organizations/org-a/catalog/medicines', ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? ''
        const data = q.toLowerCase().includes('ibu')
          ? [
              {
                id: 'med-ibu',
                generic_name: 'Ibuprofen',
                label: 'Ibuprofen 200 mg tablet',
                strength: '200 mg',
                dosage_form: 'tablet',
                status: 'active',
                is_prescription_only: false,
                products: [{ id: 'prod-ibu', brand_name: 'Advil' }],
              },
            ]
          : []
        return HttpResponse.json(buildPaginated(data, { per_page: 10 }))
      }),
      http.post(`${API_BASE}/imports/import-2/approve`, async ({ request }) => {
        const body = await request.json()
        approveRequests.push(body)

        if (approveRequests.length === 1) {
          return HttpResponse.json(
            {
              message: 'The given data was invalid.',
              code: 'validation_failed',
              errors: {
                file: [
                  'This file has already been applied to this branch. Pass force=true to intentionally apply it again.',
                ],
              },
            },
            { status: 422 },
          )
        }

        record = { ...record, status: 'completed', completed_at: '2026-12-21T02:00:00Z' }
        return HttpResponse.json({ data: record })
      }),
    )

    renderWizard(`${BASE}/imports/import-2`)
    const user = userEvent.setup()

    // A previewed import resumes at step 4 and shows the snapshot banner.
    expect(await screen.findByRole('heading', { name: 'Preview' })).toBeInTheDocument()
    expect(screen.getByText(/not in latest snapshot/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Download rejected rows/i })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Continue to match review' }))
    const reviewList = await screen.findByRole('list', { name: 'Rows needing match review' })
    expect(within(reviewList).getAllByRole('listitem')).toHaveLength(3)

    // Nothing is auto-confirmed just by opening the review step.
    expect(matchRequests).toHaveLength(0)

    const suggestedCard = screen.getByTestId('match-row-row-suggested')
    await user.click(
      within(suggestedCard).getByRole('button', { name: 'Use suggestion: Paracetamol tablet' }),
    )
    await waitFor(() => expect(matchRequests).toHaveLength(1))
    expect(matchRequests[0]).toEqual({
      rowId: 'row-suggested',
      body: { medicine_id: 'med-paracetamol', product_id: null },
    })
    expect(await screen.findByText('Row 2 matched to Paracetamol tablet.')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByTestId('match-row-row-suggested')).not.toBeInTheDocument(),
    )

    const unmatchedCard = screen.getByTestId('match-row-row-unmatched')
    await user.type(within(unmatchedCard).getByLabelText(/Search the catalog for row 3/i), 'Ibu')
    const matchButton = await within(unmatchedCard).findByRole('button', {
      name: 'Match to Ibuprofen 200 mg tablet',
    })
    await user.click(matchButton)
    await waitFor(() => expect(matchRequests).toHaveLength(2))
    expect(matchRequests[1]).toEqual({
      rowId: 'row-unmatched',
      body: { medicine_id: 'med-ibu', product_id: null },
    })
    await waitFor(() =>
      expect(screen.queryByTestId('match-row-row-unmatched')).not.toBeInTheDocument(),
    )

    // Leave the last unmatched row as-is by skipping it locally.
    const skipCard = screen.getByTestId('match-row-row-skip')
    await user.click(within(skipCard).getByRole('button', { name: 'Skip for now' }))
    expect(
      await screen.findByRole('heading', { name: 'Nothing left to review' }),
    ).toBeInTheDocument()
    expect(matchRequests).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Continue to approve' }))
    expect(await screen.findByRole('heading', { name: 'Approve and load' })).toBeInTheDocument()

    const approveButton = screen.getByRole('button', { name: 'Approve and load' })
    expect(approveButton).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /I reviewed the preview/i }))
    expect(approveButton).toBeEnabled()

    await user.click(approveButton)
    expect(await screen.findByText(/already been applied to this branch/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Apply this file again anyway' }))

    expect(await screen.findByRole('heading', { name: 'Import completed' })).toBeInTheDocument()
    expect(approveRequests).toEqual([{ force: false }, { force: true }])
    expect(screen.getByRole('link', { name: 'Open inventory' })).toBeInTheDocument()
  })
})
