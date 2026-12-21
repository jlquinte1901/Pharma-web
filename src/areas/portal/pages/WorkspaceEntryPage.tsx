import { Navigate } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { organizationPath, routes } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'

export function WorkspaceEntryPage() {
  const me = useMe()

  if (me.isPending) {
    return <p className="p-8 text-sm text-muted-foreground">Loading workspace…</p>
  }

  if (!me.data) {
    return <Navigate to={routes.login} replace />
  }

  if (me.data.is_platform_admin && me.data.memberships.length === 0) {
    return <Navigate to={routes.admin} replace />
  }

  if (me.data.memberships.length === 0) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <Card>
          <CardHeader>
            <CardTitle>No pharmacy access yet</CardTitle>
            <CardDescription>
              Your account is not a member of an active pharmacy organization.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                Ask a pharmacy owner to invite you, or accept the invitation link from your email.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </main>
    )
  }

  return (
    <Navigate
      to={`${organizationPath(me.data.memberships[0].organization.id)}/dashboard`}
      replace
    />
  )
}
