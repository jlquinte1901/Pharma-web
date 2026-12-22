import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { UserPlus, Users } from 'lucide-react'
import { useBranches } from '@/areas/portal/api/useBranches'
import { useInvitations, useMembers } from '@/areas/portal/api/staffQueries'
import {
  useInviteMember,
  useRemoveMember,
  useRevokeInvitation,
  useUpdateMember,
} from '@/areas/portal/api/staffMutations'
import { PortalForbidden } from '@/areas/portal/components/PortalForbidden'
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type Invitation,
  type Member,
  type TenantRole,
} from '@/areas/portal/model/staff/types'
import { apiErrorMessage, apiFieldErrors, toApiError } from '@/shared/api/errors'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

const ROLE_BADGE: Record<TenantRole, string> = {
  owner: 'bg-primary/10 text-primary',
  staff: 'bg-muted text-foreground',
}

const INVITATION_STATUS_META: Record<Invitation['status'], { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-status-low/10 text-status-low' },
  accepted: { label: 'Accepted', className: 'bg-status-in-stock/10 text-status-in-stock' },
  revoked: { label: 'Revoked', className: 'bg-muted text-muted-foreground' },
  expired: { label: 'Expired', className: 'bg-muted text-muted-foreground' },
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

export function StaffPage() {
  const { organizationId = '' } = useParams()
  const me = useMe()
  const branches = useBranches(organizationId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const isOwner = membership?.role === 'owner'

  const members = useMembers(organizationId, { per_page: 50 }, isOwner)
  const invitations = useInvitations(organizationId, { per_page: 50 }, isOwner)
  const invite = useInviteMember(organizationId)
  const revoke = useRevokeInvitation(organizationId)
  const updateMember = useUpdateMember(organizationId)
  const removeMember = useRemoveMember(organizationId)

  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<TenantRole>('staff')
  const [inviteBranches, setInviteBranches] = useState<Set<string>>(new Set())
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteFieldErrors, setInviteFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [editing, setEditing] = useState<Member | null>(null)
  const [editRole, setEditRole] = useState<TenantRole>('staff')
  const [editBranches, setEditBranches] = useState<Set<string>>(new Set())
  const [editError, setEditError] = useState<string | null>(null)
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({})

  const [removing, setRemoving] = useState<Member | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)

  if (!me.data) {
    return null
  }

  if (!isOwner) {
    return (
      <PortalForbidden description="Only pharmacy owners can invite staff, change roles, assign branches, or revoke invitations." />
    )
  }

  const branchList = branches.data ?? []
  const branchName = (id: string) => branchList.find((branch) => branch.id === id)?.name ?? id

  function toggleBranch(
    setter: (updater: (current: Set<string>) => Set<string>) => void,
    id: string,
  ) {
    setter((current) => {
      const next = new Set(current)

      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }

      return next
    })
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setInviteError(null)
    setInviteFieldErrors({})
    setNotice(null)
    const email = inviteEmail.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setInviteError('Enter a valid email address.')
      return
    }

    if (inviteRole === 'staff' && inviteBranches.size === 0) {
      setInviteError('Select at least one branch for a staff member.')
      return
    }

    try {
      const created = await invite.mutateAsync({
        email,
        role: inviteRole,
        branch_ids: inviteRole === 'staff' ? Array.from(inviteBranches) : undefined,
      })
      setInviteEmail('')
      setInviteRole('staff')
      setInviteBranches(new Set())
      setNotice(
        `Invitation sent to ${created.email}. It expires ${formatTimestamp(created.expires_at)}.`,
      )
    } catch (caught) {
      setInviteError(apiErrorMessage(caught, 'Could not send the invitation.'))
      setInviteFieldErrors(apiFieldErrors(caught))
    }
  }

  async function handleRevoke(invitation: Invitation) {
    setActionError(null)
    setNotice(null)

    try {
      await revoke.mutateAsync(invitation.id)
      setNotice(`Invitation for ${invitation.email} revoked.`)
    } catch (caught) {
      setActionError(apiErrorMessage(caught, 'Could not revoke the invitation.'))
    }
  }

  function openEdit(member: Member) {
    setEditing(member)
    setEditRole(member.role)
    setEditBranches(new Set(member.branch_ids ?? []))
    setEditError(null)
    setEditFieldErrors({})
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!editing) {
      return
    }

    setEditError(null)
    setEditFieldErrors({})

    if (editRole === 'staff' && editBranches.size === 0) {
      setEditError('Select at least one branch for a staff member.')
      return
    }

    try {
      await updateMember.mutateAsync({
        membershipId: editing.id,
        role: editRole,
        branch_ids: editRole === 'staff' ? Array.from(editBranches) : undefined,
      })
      setNotice(`Updated ${editing.user.name} (${ROLE_LABELS[editRole]}).`)
      setEditing(null)
    } catch (caught) {
      setEditError(apiErrorMessage(caught, 'Could not update the member.'))
      setEditFieldErrors(apiFieldErrors(caught))
    }
  }

  async function handleRemove() {
    if (!removing) {
      return
    }

    setRemoveError(null)

    try {
      await removeMember.mutateAsync(removing.id)
      setNotice(`Removed ${removing.user.name} from the organization.`)
      setRemoving(null)
    } catch (caught) {
      setRemoveError(apiErrorMessage(caught, 'Could not remove the member.'))
    }
  }

  if (members.isError && !members.data) {
    const error = toApiError(members.error)

    return (
      <ErrorState
        title="We could not load staff"
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void members.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          {membership?.organization.name} · Staff
        </p>
        <h1 className="text-2xl font-semibold">Staff and invitations</h1>
        <p className="text-sm text-muted-foreground">
          Invite staff, assign them to branches, change roles, or revoke access. Staff only see and
          adjust stock for their assigned branches.
        </p>
      </div>

      {notice ? (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{notice}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNotice(null)}>
              Dismiss
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {actionError ? (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      <form
        className="space-y-4 rounded-xl border bg-card p-4"
        onSubmit={(event) => void handleInvite(event)}
        noValidate
      >
        <div className="flex items-center gap-2">
          <UserPlus aria-hidden="true" className="size-5 text-primary" />
          <h2 className="text-base font-semibold">Invite a member</h2>
        </div>

        {inviteError ? (
          <Alert variant="destructive">
            <AlertDescription>{inviteError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              autoComplete="off"
              placeholder="staff@example.com"
              value={inviteEmail}
              disabled={invite.isPending}
              onChange={(event) => setInviteEmail(event.target.value)}
            />
            {inviteFieldErrors.email ? (
              <p className="text-xs text-destructive">{inviteFieldErrors.email}</p>
            ) : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="invite-role">Role</Label>
            <select
              id="invite-role"
              className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
              value={inviteRole}
              disabled={invite.isPending}
              onChange={(event) => {
                setInviteRole(event.target.value as TenantRole)
                setInviteError(null)
              }}
            >
              <option value="staff">Staff</option>
              <option value="owner">Owner</option>
            </select>
            <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[inviteRole]}</p>
          </div>
        </div>

        {inviteRole === 'staff' ? (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Assigned branches</legend>
            <div className="flex flex-wrap gap-3">
              {branchList.map((branch) => (
                <label key={branch.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={inviteBranches.has(branch.id)}
                    disabled={invite.isPending}
                    onChange={() => toggleBranch(setInviteBranches, branch.id)}
                  />
                  {branch.name}
                </label>
              ))}
            </div>
            {branchList.length === 0 ? (
              <p className="text-xs text-muted-foreground">No branches available yet.</p>
            ) : null}
            {inviteFieldErrors.branch_ids ? (
              <p className="text-xs text-destructive">{inviteFieldErrors.branch_ids}</p>
            ) : null}
          </fieldset>
        ) : null}

        <div className="flex justify-end">
          <Button type="submit" disabled={invite.isPending}>
            {invite.isPending ? 'Sending…' : 'Send invitation'}
          </Button>
        </div>
      </form>

      <section aria-labelledby="members-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Users aria-hidden="true" className="size-5 text-primary" />
          <h2 id="members-heading" className="text-lg font-semibold">
            Members
          </h2>
        </div>

        {members.isPending ? (
          <p className="text-sm text-muted-foreground">Loading members…</p>
        ) : (members.data?.data.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No members yet.
          </p>
        ) : (
          <ul aria-label="Organization members" className="grid gap-3 md:grid-cols-2">
            {members.data?.data.map((member) => (
              <li key={member.id} className="space-y-2 rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{member.user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_BADGE[member.role]}`}
                  >
                    {ROLE_LABELS[member.role]}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {member.role === 'owner'
                    ? 'All branches · full access'
                    : member.branch_ids && member.branch_ids.length > 0
                      ? member.branch_ids.map(branchName).join(', ')
                      : 'No branch assigned'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Edit ${member.user.name}`}
                    onClick={() => openEdit(member)}
                  >
                    Edit
                  </Button>
                  {member.user.id === me.data.id ? (
                    <span className="text-xs text-muted-foreground">This is your account</span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${member.user.name}`}
                      onClick={() => {
                        setRemoving(member)
                        setRemoveError(null)
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="invitations-heading" className="space-y-3">
        <h2 id="invitations-heading" className="text-lg font-semibold">
          Invitations
        </h2>

        {invitations.isPending ? (
          <p className="text-sm text-muted-foreground">Loading invitations…</p>
        ) : invitations.isError && !invitations.data ? (
          (() => {
            const error = toApiError(invitations.error)

            return (
              <ErrorState
                title="We could not load invitations"
                message={error.message}
                requestId={error.requestId}
                onRetry={() => void invitations.refetch()}
              />
            )
          })()
        ) : (invitations.data?.data.length ?? 0) === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No invitations yet.
          </p>
        ) : (
          <ul aria-label="Invitations" className="space-y-2">
            {invitations.data?.data.map((invitation) => {
              const statusMeta = INVITATION_STATUS_META[invitation.status]

              return (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{invitation.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {ROLE_LABELS[invitation.role]}
                      {invitation.role === 'staff' && invitation.branch_ids.length > 0
                        ? ` · ${invitation.branch_ids.map(branchName).join(', ')}`
                        : ''}{' '}
                      · expires {formatTimestamp(invitation.expires_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                    {invitation.status === 'pending' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={`Revoke invitation for ${invitation.email}`}
                        disabled={revoke.isPending}
                        onClick={() => void handleRevoke(invitation)}
                      >
                        Revoke
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <Dialog
        open={editing !== null}
        onOpenChange={(next) => {
          if (!next) {
            setEditing(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <form className="space-y-4" onSubmit={(event) => void handleSaveEdit(event)} noValidate>
            <DialogHeader>
              <DialogTitle>Edit {editing?.user.name}</DialogTitle>
              <DialogDescription>
                Change this member's role and, for staff, which branches they can access.
              </DialogDescription>
            </DialogHeader>

            {editError ? (
              <Alert variant="destructive">
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-1">
              <Label htmlFor="edit-member-role">Role</Label>
              <select
                id="edit-member-role"
                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
                value={editRole}
                disabled={updateMember.isPending}
                onChange={(event) => {
                  setEditRole(event.target.value as TenantRole)
                  setEditError(null)
                }}
              >
                <option value="staff">Staff</option>
                <option value="owner">Owner</option>
              </select>
              <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[editRole]}</p>
              {editFieldErrors.role ? (
                <p className="text-xs text-destructive">{editFieldErrors.role}</p>
              ) : null}
            </div>

            {editRole === 'staff' ? (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Assigned branches</legend>
                <div className="flex flex-wrap gap-3">
                  {branchList.map((branch) => (
                    <label key={branch.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={editBranches.has(branch.id)}
                        disabled={updateMember.isPending}
                        onChange={() => toggleBranch(setEditBranches, branch.id)}
                      />
                      {branch.name}
                    </label>
                  ))}
                </div>
                {editFieldErrors.branch_ids ? (
                  <p className="text-xs text-destructive">{editFieldErrors.branch_ids}</p>
                ) : null}
              </fieldset>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={updateMember.isPending}
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMember.isPending}>
                {updateMember.isPending ? 'Saving…' : 'Save changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={removing !== null}
        onOpenChange={(next) => {
          if (!next && !removeMember.isPending) {
            setRemoving(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md" showCloseButton={!removeMember.isPending}>
          <DialogHeader>
            <DialogTitle>Remove {removing?.user.name}?</DialogTitle>
            <DialogDescription>
              This removes their access to {membership?.organization.name} and unassigns their
              branches. Stock records they created are kept.
            </DialogDescription>
          </DialogHeader>
          {removeError ? (
            <Alert variant="destructive">
              <AlertDescription>{removeError}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={removeMember.isPending}
              onClick={() => setRemoving(null)}
            >
              Keep member
            </Button>
            <Button
              type="button"
              disabled={removeMember.isPending}
              onClick={() => void handleRemove()}
            >
              {removeMember.isPending ? 'Removing…' : 'Remove member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
