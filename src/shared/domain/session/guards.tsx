import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { homePathFor, requiresTwoFactor } from '@/shared/domain/session/model/types'
import { loginRedirectPath } from '@/shared/lib/redirect'
import { routes } from '@/shared/lib/routes'

function SessionLoading() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Loading your session…</p>
    </main>
  )
}

export function RequireAuth() {
  const me = useMe()
  const location = useLocation()

  if (me.isPending) {
    return <SessionLoading />
  }

  if (!me.data) {
    return <Navigate to={loginRedirectPath(location.pathname, location.search)} replace />
  }

  return <Outlet />
}

export function RequireTwoFactor() {
  const me = useMe()

  if (me.isPending) {
    return <SessionLoading />
  }

  if (me.data && requiresTwoFactor(me.data) && !me.data.two_factor_enabled) {
    return <Navigate to={`${routes.security}?required=1`} replace />
  }

  return <Outlet />
}

export function RequireOrgMembership() {
  const me = useMe()
  const { organizationId, branchId } = useParams()
  const location = useLocation()

  if (me.isPending) {
    return <SessionLoading />
  }

  if (!me.data) {
    return <Navigate to={loginRedirectPath(location.pathname, location.search)} replace />
  }

  if (!organizationId) {
    return <Outlet />
  }

  const membership = me.data.memberships.find((item) => item.organization.id === organizationId)

  if (!membership) {
    return <Navigate to={routes.forbidden} state={{ from: location.pathname }} replace />
  }

  if (
    branchId &&
    membership.role === 'staff' &&
    !(membership.branch_ids ?? []).includes(branchId)
  ) {
    return <Navigate to={routes.forbidden} state={{ from: location.pathname }} replace />
  }

  return <Outlet />
}

export function RequireGuest() {
  const me = useMe()

  if (me.isPending) {
    return <SessionLoading />
  }

  if (me.data) {
    return <Navigate to={homePathFor(me.data)} replace />
  }

  return <Outlet />
}

export function RequirePlatformAdmin() {
  const me = useMe()

  if (me.isPending) {
    return <SessionLoading />
  }

  if (!me.data?.is_platform_admin) {
    return <Navigate to={me.data ? homePathFor(me.data) : routes.login} replace />
  }

  return <Outlet />
}
