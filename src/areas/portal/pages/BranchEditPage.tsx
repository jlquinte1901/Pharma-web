import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useBranch, useUpdateBranch } from '@/areas/portal/api/branchMutations'
import { BranchForm } from '@/areas/portal/components/BranchForm'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { toApiError } from '@/shared/api/errors'
import { organizationPath, routes, workspacePath } from '@/shared/lib/routes'
import { ErrorState } from '@/shared/ui/error-state'

export function BranchEditPage() {
  const { organizationId = '', branchId = '' } = useParams()
  const me = useMe()
  const branch = useBranch(organizationId, branchId)
  const updateBranch = useUpdateBranch(organizationId, branchId)
  const navigate = useNavigate()
  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)

  if (membership && membership.role !== 'owner') {
    return <Navigate to={routes.forbidden} state={{ from: location.pathname }} replace />
  }

  if (branch.isPending) {
    return <p className="text-sm text-muted-foreground">Loading branch…</p>
  }

  if (branch.isError) {
    const error = toApiError(branch.error)

    return (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void branch.refetch()}
      />
    )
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
        <h1 className="mt-2 text-2xl font-semibold">Edit {branch.data.name}</h1>
      </div>

      <BranchForm
        mode="edit"
        initial={branch.data}
        isPending={updateBranch.isPending}
        onSubmit={async (payload) => {
          await updateBranch.mutateAsync(payload)
          navigate(workspacePath(organizationId, branchId))
        }}
      />
    </div>
  )
}
