import { Link, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useBranches } from '@/areas/portal/api/useBranches'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { toApiError } from '@/shared/api/errors'
import { organizationPath, workspacePath } from '@/shared/lib/routes'
import { buttonVariants } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'

export function BranchesPage() {
  const { organizationId = '' } = useParams()
  const me = useMe()
  const branches = useBranches(organizationId)
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const canManage = membership?.role === 'owner'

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

  const branchesBase = `${organizationPath(organizationId)}/branches`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
            {membership?.organization.name}
          </p>
          <h1 className="text-2xl font-semibold">Branches</h1>
          <p className="text-sm text-muted-foreground">
            Manage branch details, pin location, and opening hours.
          </p>
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <Link
              className={buttonVariants({ variant: 'outline' })}
              to={`/portal/onboarding?organization=${organizationId}`}
            >
              Setup guide
            </Link>
            <Link className={buttonVariants()} to={`${branchesBase}/new`}>
              <Plus aria-hidden="true" />
              Add branch
            </Link>
          </div>
        ) : null}
      </div>

      {branches.data.length === 0 ? (
        <EmptyState
          title="No branches yet"
          description="Add the first branch with its pin and hours so inventory can be managed."
          action={
            canManage ? (
              <Link className={buttonVariants()} to={`${branchesBase}/new`}>
                Add first branch
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {branches.data.map((branch) => (
            <Card key={branch.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>{branch.name}</CardTitle>
                    <CardDescription>
                      {branch.address.line_1}, {branch.address.city_municipality},{' '}
                      {branch.address.province}
                    </CardDescription>
                  </div>
                  <span
                    className={
                      branch.verification_status === 'verified'
                        ? 'rounded-full bg-status-in-stock/10 px-2.5 py-1 text-xs font-medium text-status-in-stock'
                        : 'rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground'
                    }
                  >
                    {branch.verification_status === 'verified' ? 'Verified' : 'Declared'}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Phone</dt>
                    <dd>{branch.phone ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Location</dt>
                    <dd>
                      {branch.location?.lat !== null && branch.location?.lat !== undefined
                        ? `${branch.location.lat.toFixed(4)}, ${branch.location.lng?.toFixed(4)}`
                        : 'Not set'}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2">
                  <Link
                    className={buttonVariants({ size: 'sm' })}
                    to={workspacePath(organizationId, branch.id)}
                  >
                    Open workspace
                  </Link>
                  {canManage ? (
                    <Link
                      className={buttonVariants({ size: 'sm', variant: 'outline' })}
                      to={`${branchesBase}/${branch.id}/edit`}
                    >
                      Edit branch
                    </Link>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
