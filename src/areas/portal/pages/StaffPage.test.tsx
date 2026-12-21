import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StaffPage } from '@/areas/portal/pages/StaffPage'
import type { Invitation, Member } from '@/areas/portal/model/staff/types'
import { buildPaginated, buildPortalBranch } from '@/test/fixtures/portal'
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
      permissions: ['inventory.view', 'staff.manage', 'reports.view'],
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
const ownerMember: Member = {
  id: 'membership-owner',
  organization: { id: 'org-a', name: 'Alpha Pharmacy', status: 'active' },
  user: { id: 'user-owner', name: 'Owner Person', email: 'owner@example.com' },
  role: 'owner',
  branch_ids: null,
  created_at: '2026-12-01T00:00:00Z',
}
const janeMember: Member = {
  id: 'membership-jane',
  organization: { id: 'org-a', name: 'Alpha Pharmacy', status: 'active' },
  user: { id: 'user-jane', name: 'Jane Staff', email: 'jane@example.com' },
  role: 'staff',
  branch_ids: ['branch-1'],
  created_at: '2026-12-02T00:00:00Z',
}

function renderStaff(me = ownerMe) {
  server.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ data: me })),
    http.get(`${ORG_API}/branches`, () =>
      HttpResponse.json({
        data: [
          buildPortalBranch({ id: 'branch-1', name: 'Branch One' }),
          buildPortalBranch({ id: 'branch-2', name: 'Branch Two' }),
        ],
      }),
    ),
  )

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/organizations/org-a/staff']}>
        <Routes>
          <Route path="/portal/organizations/:organizationId/staff" element={<StaffPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('StaffPage', () => {
  it('invites a staff member with assigned branches and revokes pending invitations', async () => {
    const members = [ownerMember, janeMember]
    let invitations: Invitation[] = [
      {
        id: 'inv-1',
        email: 'pending@example.com',
        role: 'staff',
        branch_ids: ['branch-1'],
        status: 'pending',
        expires_at: '2026-12-24T00:00:00Z',
        accepted_at: null,
        revoked_at: null,
        created_at: '2026-12-21T00:00:00Z',
      },
    ]
    const invitePosts: unknown[] = []
    const deletedInvitations: string[] = []

    server.use(
      http.get(`${ORG_API}/members`, () => HttpResponse.json(buildPaginated(members))),
      http.get(`${ORG_API}/invitations`, () => HttpResponse.json(buildPaginated(invitations))),
      http.post(`${ORG_API}/invitations`, async ({ request }) => {
        const body = (await request.json()) as {
          email: string
          role: 'owner' | 'staff'
          branch_ids?: string[]
        }
        invitePosts.push(body)
        const created: Invitation = {
          id: 'inv-new',
          email: body.email,
          role: body.role,
          branch_ids: body.branch_ids ?? [],
          status: 'pending',
          expires_at: '2026-12-24T12:00:00Z',
          accepted_at: null,
          revoked_at: null,
          created_at: '2026-12-21T01:00:00Z',
        }
        invitations = [created, ...invitations]
        return HttpResponse.json({ data: created }, { status: 201 })
      }),
      http.delete(`${ORG_API}/invitations/:invitationId`, ({ params }) => {
        const id = String(params.invitationId)
        deletedInvitations.push(id)
        invitations = invitations.filter((invitation) => invitation.id !== id)
        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderStaff()
    const user = userEvent.setup()

    expect(await screen.findByText('Jane Staff')).toBeInTheDocument()
    expect(screen.getByText('pending@example.com')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'new-staff@example.com')
    await user.click(screen.getByRole('checkbox', { name: 'Branch One' }))
    await user.click(screen.getByRole('button', { name: 'Send invitation' }))

    await waitFor(() => expect(invitePosts).toHaveLength(1))
    expect(invitePosts[0]).toEqual({
      email: 'new-staff@example.com',
      role: 'staff',
      branch_ids: ['branch-1'],
    })
    expect(await screen.findByText(/Invitation sent to new-staff@example\.com/)).toBeInTheDocument()
    expect(await screen.findByText('new-staff@example.com')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Revoke invitation for pending@example.com' }),
    )
    await waitFor(() => expect(deletedInvitations).toEqual(['inv-1']))
    expect(
      await screen.findByText('Invitation for pending@example.com revoked.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('pending@example.com')).not.toBeInTheDocument())
    expect(members).toHaveLength(2)
  })

  it('edits a member role/branches and removes a member', async () => {
    let members = [ownerMember, janeMember]
    const patchBodies: unknown[] = []
    const deletedMembers: string[] = []

    server.use(
      http.get(`${ORG_API}/members`, () => HttpResponse.json(buildPaginated(members))),
      http.get(`${ORG_API}/invitations`, () => HttpResponse.json(buildPaginated([]))),
      http.patch(`${ORG_API}/members/:membershipId`, async ({ request, params }) => {
        const body = (await request.json()) as { role: 'owner' | 'staff'; branch_ids?: string[] }
        patchBodies.push({ id: String(params.membershipId), body })
        members = members.map((member) =>
          member.id === params.membershipId
            ? {
                ...member,
                role: body.role,
                branch_ids: body.role === 'staff' ? (body.branch_ids ?? []) : null,
              }
            : member,
        )
        return HttpResponse.json({ data: members.find((m) => m.id === params.membershipId) })
      }),
      http.delete(`${ORG_API}/members/:membershipId`, ({ params }) => {
        deletedMembers.push(String(params.membershipId))
        members = members.filter((member) => member.id !== params.membershipId)
        return new HttpResponse(null, { status: 204 })
      }),
    )

    renderStaff()
    const user = userEvent.setup()

    expect(await screen.findByText('Jane Staff')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Edit Jane Staff' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Edit Jane Staff')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('checkbox', { name: 'Branch Two' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(patchBodies).toHaveLength(1))
    expect(patchBodies[0]).toEqual({
      id: 'membership-jane',
      body: { role: 'staff', branch_ids: ['branch-1', 'branch-2'] },
    })
    expect(await screen.findByText('Updated Jane Staff (Staff).')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    const memberList = screen.getByRole('list', { name: 'Organization members' })
    await waitFor(() =>
      expect(within(memberList).getByText('Branch One, Branch Two')).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: 'Remove Jane Staff' }))
    const removeDialog = await screen.findByRole('dialog')
    expect(within(removeDialog).getByText('Remove Jane Staff?')).toBeInTheDocument()
    await user.click(within(removeDialog).getByRole('button', { name: 'Remove member' }))

    await waitFor(() => expect(deletedMembers).toEqual(['membership-jane']))
    expect(await screen.findByText('Removed Jane Staff from the organization.')).toBeInTheDocument()
    await waitFor(() =>
      expect(within(memberList).queryByText('Jane Staff')).not.toBeInTheDocument(),
    )
    expect(within(memberList).getByText('Owner Person')).toBeInTheDocument()
  })

  it('renders a clean forbidden state for staff accounts without calling member APIs', async () => {
    let staffApiRequests = 0

    server.use(
      http.get(`${ORG_API}/members`, () => {
        staffApiRequests += 1
        return HttpResponse.json(buildPaginated([]))
      }),
      http.get(`${ORG_API}/invitations`, () => {
        staffApiRequests += 1
        return HttpResponse.json(buildPaginated([]))
      }),
    )

    renderStaff(staffMe)

    expect(
      await screen.findByRole('heading', { name: "You don't have access to this page" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Only pharmacy owners can invite staff/i)).toBeInTheDocument()
    expect(staffApiRequests).toBe(0)
  })
})
