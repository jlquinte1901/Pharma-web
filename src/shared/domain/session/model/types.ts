import { routes } from '@/shared/lib/routes'

export type OrganizationStatus = 'pending' | 'active' | 'suspended'

export type OrganizationSummary = {
  id: string
  name: string
  status: OrganizationStatus
}

export type Membership = {
  id: string
  organization: OrganizationSummary
  role: 'owner' | 'staff'
  permissions: string[]
  branch_ids: string[] | null
}

export type Me = {
  id: string
  name: string
  email: string
  email_verified_at: string | null
  status: 'active' | 'suspended'
  is_platform_admin: boolean
  two_factor_enabled: boolean
  created_at: string | null
  memberships: Membership[]
}

export type Branch = {
  id: string
  organization_id: string
  name: string
  status: OrganizationStatus
  address: {
    line_1: string
    line_2: string | null
    barangay: string | null
    city_municipality: string
    province: string
    postal_code: string | null
    country: string
  }
  phone: string | null
  verification_status: 'declared' | 'verified'
}

export function requiresTwoFactor(me: Me): boolean {
  return me.is_platform_admin || me.memberships.some((membership) => membership.role === 'owner')
}

export function homePathFor(me: Me | null): string {
  if (me?.is_platform_admin) {
    return routes.admin
  }

  if (me && me.memberships.length > 0) {
    return routes.tenant
  }

  return routes.login
}
