import { Link, useNavigate } from 'react-router-dom'
import { useLogout } from '@/shared/domain/session/api/authMutations'
import type { Branch, Me } from '@/shared/domain/session/model/types'
import { routes, organizationPath, workspacePath } from '@/shared/lib/routes'
import { Button, buttonVariants } from '@/shared/ui/button'

type WorkspaceHeaderProps = {
  me: Me
  activeOrganizationId: string
  activeBranchId: string
  branches: Branch[]
}

export function WorkspaceHeader({
  me,
  activeOrganizationId,
  activeBranchId,
  branches,
}: WorkspaceHeaderProps) {
  const navigate = useNavigate()
  const logout = useLogout()
  const activeBranch = branches.find((branch) => branch.id === activeBranchId)
  const activeMembership = me.memberships.find(
    (membership) => membership.organization.id === activeOrganizationId,
  )

  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
        <Link className="mr-2 font-semibold" to={routes.home}>
          PharmaSpot
        </Link>

        <label className="sr-only" htmlFor="organization-switcher">
          Organization
        </label>
        <select
          id="organization-switcher"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={activeOrganizationId}
          onChange={(event) => navigate(organizationPath(event.target.value))}
        >
          {me.memberships.map((membership) => (
            <option key={membership.organization.id} value={membership.organization.id}>
              {membership.organization.name}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="branch-switcher">
          Branch
        </label>
        <select
          id="branch-switcher"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={activeBranchId}
          onChange={(event) => navigate(workspacePath(activeOrganizationId, event.target.value))}
        >
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>

        {activeMembership ? (
          <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium capitalize">
            {activeMembership.role}
          </span>
        ) : null}

        <div className="ml-auto flex items-center gap-2">
          {activeBranch ? (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {activeBranch.address.city_municipality}
            </span>
          ) : null}

          {me.is_platform_admin ? (
            <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={routes.admin}>
              Admin
            </Link>
          ) : null}

          <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to={routes.security}>
            2FA
          </Link>

          <span className="hidden text-sm text-muted-foreground md:inline">{me.name}</span>

          <Button
            size="sm"
            variant="outline"
            disabled={logout.isPending}
            onClick={() => {
              logout.mutate(undefined, {
                onSettled: () => navigate(routes.login, { replace: true }),
              })
            }}
          >
            {logout.isPending ? 'Signing out…' : 'Sign out'}
          </Button>
        </div>
      </div>
    </header>
  )
}
