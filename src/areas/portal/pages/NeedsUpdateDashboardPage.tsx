import { Navigate, useParams } from 'react-router-dom'
import { useBranches } from '@/areas/portal/api/useBranches'
import { NeedsUpdatePanel } from '@/areas/portal/components/NeedsUpdatePanel'
import { visibleBranchesFor } from '@/areas/portal/model/workspace/visibleBranches'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { toApiError } from '@/shared/api/errors'
import { routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { ErrorState } from '@/shared/ui/error-state'

export function NeedsUpdateDashboardPage() {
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
    return <p className="text-sm text-muted-foreground">Loading branches…</p>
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

  if (visibleBranches.length === 0 && membership.role === 'owner') {
    return <Navigate to={`/portal/onboarding?organization=${organizationId}`} replace />
  }

  if (visibleBranches.length === 0) {
    return (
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
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          {membership.organization.name} · Portal home
        </p>
        <h1 className="mt-1 text-2xl font-semibold">Needs update</h1>
        <p className="text-sm text-muted-foreground">
          Confirm stale stock first — the most overdue items appear first. Confirming or adjusting
          stock resets freshness for customers.
        </p>
      </div>

      <NeedsUpdatePanel organizationId={organizationId} branches={visibleBranches} />
    </div>
  )
}
