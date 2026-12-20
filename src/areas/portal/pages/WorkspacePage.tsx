import { Navigate, useParams } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { useBranches } from '@/areas/portal/api/useBranches'
import { visibleBranchesFor } from '@/areas/portal/model/workspace/visibleBranches'
import { organizationPath } from '@/shared/lib/routes'
import { toApiError } from '@/shared/api/errors'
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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          {membership.organization.name}
        </p>
        <h1 className="text-2xl font-semibold">{activeBranch.name}</h1>
        <p className="text-sm text-muted-foreground">
          {activeBranch.address.city_municipality}, {activeBranch.address.province}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Branch workspace</CardTitle>
            <CardDescription>
              Inventory, imports, and reports will attach to this organization and branch.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Active IDs are kept in the URL so refreshes and shared links stay scoped.
            </p>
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
        <Card>
          <CardHeader>
            <CardTitle>Next phase</CardTitle>
            <CardDescription>Branch, inventory, and location tools.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              The portal shell and navigation are ready for the Phase F2 workspace.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
