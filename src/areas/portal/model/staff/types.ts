export type TenantRole = 'owner' | 'staff'

export type UserSummary = {
  id: string
  name: string
  email: string
}

export type Member = {
  id: string
  organization: { id: string; name: string; status: string }
  user: UserSummary
  role: TenantRole
  branch_ids: string[] | null
  created_at: string | null
}

export type Invitation = {
  id: string
  email: string
  role: TenantRole
  branch_ids: string[]
  status: 'accepted' | 'revoked' | 'expired' | 'pending'
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
  created_at: string | null
}

export const ROLE_LABELS: Record<TenantRole, string> = {
  owner: 'Owner',
  staff: 'Staff',
}

export const ROLE_DESCRIPTIONS: Record<TenantRole, string> = {
  owner:
    'Full access: inventory, imports, branches, staff, reports, audit log, and catalog suggestions.',
  staff:
    'Can view and adjust stock for assigned branches only. No staff, reports, audit, imports, or catalog access.',
}
