import type { Branch, Me } from '@/entities/session/model/types'

export function visibleBranchesFor(
  me: Me,
  organizationId: string,
  branches: Branch[],
): Branch[] {
  const membership = me.memberships.find(
    (item) => item.organization.id === organizationId,
  )

  if (!membership) {
    return []
  }

  if (membership.role === 'owner' || membership.branch_ids === null) {
    return branches
  }

  const allowed = new Set(membership.branch_ids)

  return branches.filter((branch) => allowed.has(branch.id))
}
