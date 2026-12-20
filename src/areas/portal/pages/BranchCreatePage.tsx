import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCreateBranch } from '@/areas/portal/api/branchMutations'
import { BranchForm } from '@/areas/portal/components/BranchForm'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { organizationPath, routes, workspacePath } from '@/shared/lib/routes'
import { buttonVariants } from '@/shared/ui/button'

export function BranchCreatePage() {
  const { organizationId = '' } = useParams()
  const me = useMe()
  const createBranch = useCreateBranch(organizationId)
  const navigate = useNavigate()
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)

  if (membership && membership.role !== 'owner') {
    return <Navigate to={routes.forbidden} state={{ from: location.pathname }} replace />
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          className="text-sm text-muted-foreground underline underline-offset-4"
          to={`${organizationPath(organizationId)}/branches`}
        >
          ← Back to branches
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Add branch</h1>
        <p className="text-sm text-muted-foreground">
          Set the branch address, pin location, and hours.
        </p>
      </div>

      <BranchForm
        mode="create"
        isPending={createBranch.isPending}
        onSubmit={async (payload) => {
          const branch = await createBranch.mutateAsync(payload)
          navigate(workspacePath(organizationId, branch.id))
        }}
      />

      <Link
        className={buttonVariants({ variant: 'ghost' })}
        to={`${organizationPath(organizationId)}/branches`}
      >
        Cancel
      </Link>
    </div>
  )
}
