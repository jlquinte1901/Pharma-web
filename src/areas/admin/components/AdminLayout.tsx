import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useLogout } from '@/shared/domain/session/api/authMutations'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { routes } from '@/shared/lib/routes'
import { cn } from '@/shared/lib/utils'
import { Button, buttonVariants } from '@/shared/ui/button'
import { useAdminIdleTimeout, ADMIN_IDLE_TIMEOUT_MS } from '@/areas/admin/hooks/useAdminIdleTimeout'

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin' },
  { label: 'Organizations', to: '/admin/organizations' },
  { label: 'Branches', to: '/admin/branches' },
  { label: 'Catalog', to: '/admin/catalog' },
  { label: 'Suggestions', to: '/admin/suggestions' },
  { label: 'Reports', to: '/admin/reports' },
  { label: 'Settings', to: '/admin/settings' },
]

export function AdminLayout() {
  const me = useMe()
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogout()

  useAdminIdleTimeout(() => {
    if (logout.isPending) {
      return
    }

    logout.mutate(undefined, {
      onSettled: () => navigate(`${routes.login}?reason=idle`, { replace: true }),
    })
  })

  function signOut() {
    logout.mutate(undefined, {
      onSettled: () => navigate(routes.login, { replace: true }),
    })
  }

  return (
    <div className="min-h-svh bg-muted/20">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <p className="text-xs font-semibold tracking-widest text-primary uppercase">
              PharmaSpot Admin
            </p>
            <p className="text-sm font-semibold">{me.data?.name ?? 'Platform admin'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} to={routes.security}>
              2FA
            </Link>
            <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to={routes.home}>
              Public search
            </Link>
            <Button size="sm" variant="outline" disabled={logout.isPending} onClick={signOut}>
              {logout.isPending ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </div>
        <nav
          aria-label="Admin navigation"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 pb-2 sm:px-6"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.to === '/admin'
                ? location.pathname === '/admin' || location.pathname === '/admin/'
                : location.pathname.startsWith(item.to)

            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </header>

      <p className="mx-auto max-w-6xl px-4 pt-2 text-[11px] text-muted-foreground sm:px-6">
        Admin session signs out automatically after {Math.round(ADMIN_IDLE_TIMEOUT_MS / 60000)}{' '}
        minutes of inactivity.
      </p>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-4 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
