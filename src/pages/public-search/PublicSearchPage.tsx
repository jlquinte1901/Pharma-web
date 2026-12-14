import { Link } from 'react-router-dom'
import { usePublicConfig } from '@/entities/public-config/api/usePublicConfig'
import { routes } from '@/shared/config/routes'
import { buttonVariants } from '@/shared/ui/button'

export function PublicSearchPage() {
  const config = usePublicConfig()

  return (
    <main className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
              PharmaSpot
            </p>
            <h1 className="text-lg font-semibold">Find a pharmacy near you</h1>
          </div>
          <nav className="flex items-center gap-2">
            <Link className={buttonVariants({ variant: 'ghost' })} to={routes.login}>
              Sign in
            </Link>
            <Link className={buttonVariants()} to={routes.tenant}>
              Pharmacy portal
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="max-w-2xl space-y-4">
          <h2 className="text-4xl font-semibold tracking-tight">
            Check reported medicine availability before you travel.
          </h2>
          <p className="text-muted-foreground">
            Availability comes from pharmacies and can change. Always confirm by phone before
            visiting.
          </p>
        </div>

        <div className="mt-10 rounded-xl border bg-card p-6">
          <p className="text-sm font-medium">Backend connection</p>
          {config.isPending ? (
            <p className="mt-2 text-sm text-muted-foreground">Loading public configuration…</p>
          ) : config.isError ? (
            <p className="mt-2 text-sm text-destructive">
              {config.error.message} Start the API with <code>php artisan serve</code>.
            </p>
          ) : config.data ? (
            <div className="mt-2 space-y-1 text-sm text-muted-foreground">
              <p>
                Fresh for {config.data.data.freshness.fresh_hours}h · radius options{' '}
                {config.data.data.radius_options_km.join(', ')} km
              </p>
              <p>{config.data.data.disclaimer}</p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              The API returned an empty configuration.
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
