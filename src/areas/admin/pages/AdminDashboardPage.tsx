import { Link, useNavigate } from 'react-router-dom'
import { useLogout } from '@/shared/domain/session/api/authMutations'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { routes } from '@/shared/lib/routes'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'

export function AdminDashboardPage() {
  const me = useMe()
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <main className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
              Platform admin
            </p>
            <h1 className="text-lg font-semibold">{me.data?.name ?? 'Admin'} shell</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to={routes.security}>
              2FA
            </Link>
            <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={routes.home}>
              Public search
            </Link>
            <Button
              size="sm"
              variant="outline"
              disabled={logout.isPending}
              onClick={() => {
                logout.mutate(undefined, {
                  onSettled: () => navigate(routes.login, { replace: true }),
                })
              }}
            >
              {logout.isPending ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Admin routes are ready</CardTitle>
            <CardDescription>
              Registry, catalog, reports, and settings pages will be added next.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Admin authentication and platform-level 2FA enforcement are active.
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}
