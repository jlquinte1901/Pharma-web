import { Navigate, useParams } from 'react-router-dom'
import { useMe } from '@/entities/session/api/sessionQueries'
import { useBranches } from '@/entities/workspace/api/useBranches'
import { visibleBranchesFor } from '@/entities/workspace/model/visibleBranches'
import { WorkspaceHeader } from '@/features/workspace/ui/WorkspaceHeader'
import { organizationPath, routes } from '@/shared/config/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'

export function WorkspacePage() {
  const { organizationId = '', branchId = '' } = useParams()
  const me = useMe()
  const branches = useBranches(organizationId)

  if (!me.data) {
    return null
  }

  const membership = me.data.memberships.find(
    (item) => item.organization.id === organizationId,
  )

  if (!membership) {
    return <Navigate to={routes.tenant} replace />
  }

  if (branches.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading workspace…</p>
  }

  if (branches.isError) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <Alert variant="destructive">
          <AlertDescription>{branches.error.message}</AlertDescription>
        </Alert>
      </main>
    )
  }

  const visibleBranches = visibleBranchesFor(me.data, organizationId, branches.data)
  const activeBranch = visibleBranches.find((branch) => branch.id === branchId)

  if (!activeBranch) {
    return <Navigate to={organizationPath(organizationId)} replace />
  }

  return (
    <div className="min-h-svh bg-background">
      <WorkspaceHeader
        me={me.data}
        activeOrganizationId={organizationId}
        activeBranchId={branchId}
        branches={visibleBranches}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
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
              <CardDescription>Inventory workspace.</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                This shell is ready for the inventory list, item detail, and import screens.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
