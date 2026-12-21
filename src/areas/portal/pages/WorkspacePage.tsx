import { Link, Navigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useBranches } from '@/areas/portal/api/useBranches'
import { NeedsUpdatePanel } from '@/areas/portal/components/NeedsUpdatePanel'
import { visibleBranchesFor } from '@/areas/portal/model/workspace/visibleBranches'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { toApiError } from '@/shared/api/errors'
import { organizationPath, workspacePath } from '@/shared/lib/routes'
import { buttonVariants } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { ErrorState } from '@/shared/ui/error-state'

export function WorkspacePage() {
  const { organizationId = '', branchId = '' } = useParams()
  const me = useMe()
  const branches = useBranches(organizationId)

  if (!me.data) {
    return null
  }

  const membership = me.data.memberships.find((item) => item.organization.id === organizationId)

  if (!membership) {
    return <Navigate to={organizationPath(organizationId)} replace />
  }

  if (branches.isPending) {
    return <p className="text-sm text-muted-foreground">Loading workspace…</p>
  }

  if (branches.isError) {
    const error = toApiError(branches.error)

    return (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void branches.refetch()}
      />
    )
  }

  const visibleBranches = visibleBranchesFor(me.data, organizationId, branches.data)
  const activeBranch = visibleBranches.find((branch) => branch.id === branchId)

  if (!activeBranch) {
    return <Navigate to={organizationPath(organizationId)} replace />
  }

  const basePath = workspacePath(organizationId, activeBranch.id)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {membership.organization.name}
          </p>
          <h1 className="text-2xl font-semibold">{activeBranch.name}</h1>
          <p className="text-sm text-muted-foreground">
            {activeBranch.address.city_municipality}, {activeBranch.address.province}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={buttonVariants({ variant: 'outline' })} to={`${basePath}/inventory`}>
            Open inventory
          </Link>
          <Link className={buttonVariants()} to={`${basePath}/inventory/new`}>
            <Plus aria-hidden="true" />
            Add item
          </Link>
        </div>
      </div>

      <section aria-labelledby="branch-needs-update-heading" className="space-y-3">
        <div>
          <h2 id="branch-needs-update-heading" className="text-lg font-semibold">
            Needs update
          </h2>
          <p className="text-sm text-muted-foreground">
            Stock items at this branch that need a confirmation, most stale first.
          </p>
        </div>
        <NeedsUpdatePanel organizationId={organizationId} branches={[activeBranch]} />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Inventory</CardTitle>
            <CardDescription>
              Search, adjust stock, and publish items for this branch.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              className={buttonVariants({ variant: 'outline', size: 'sm' })}
              to={`${basePath}/inventory`}
            >
              Go to inventory
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Access</CardTitle>
            <CardDescription>Your role in this organization.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold capitalize">{membership.role}</p>
            <p className="text-sm text-muted-foreground">
              {membership.role === 'staff'
                ? 'Only assigned branches are listed.'
                : 'All organization branches are available.'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
