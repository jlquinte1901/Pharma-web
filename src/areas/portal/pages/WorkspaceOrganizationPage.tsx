import { Navigate, useParams } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { useBranches } from '@/areas/portal/api/useBranches'
import { visibleBranchesFor } from '@/areas/portal/model/workspace/visibleBranches'
import { routes, workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'

export function WorkspaceOrganizationPage() {
  const { organizationId = '' } = useParams()
  const me = useMe()
  const branches = useBranches(organizationId)

  if (!me.data) {
    return null
  }

  const membership = me.data.memberships.find((item) => item.organization.id === organizationId)

  if (!membership) {
    return <Navigate to={routes.tenant} replace />
  }

  if (branches.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading branches…</p>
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

  if (visibleBranches.length === 0 && membership.role === 'owner') {
    return <Navigate to={`/portal/onboarding?organization=${organizationId}`} replace />
  }

  if (visibleBranches.length === 0) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <Card>
          <CardHeader>
            <CardTitle>{membership.organization.name}</CardTitle>
            <CardDescription>No branches are available for this account.</CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                Staff accounts only see branches assigned to them. Ask the owner to assign one.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </main>
    )
  }

  return <Navigate to={workspacePath(organizationId, visibleBranches[0].id)} replace />
}
