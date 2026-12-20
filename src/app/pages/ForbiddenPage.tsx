import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { homePathFor } from '@/shared/domain/session/model/types'
import { buttonVariants } from '@/shared/ui/button'

export function ForbiddenPage() {
  const me = useMe()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const state = location.state as { from?: string } | null
  const from = state?.from ?? searchParams.get('from')

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/30 px-6">
      <section className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-muted-foreground">403</p>
        <h1 className="mt-2 text-2xl font-semibold">You don’t have access</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account does not have permission to open this page or branch.
        </p>
        {from ? (
          <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{from}</p>
        ) : null}
        <div className="mt-6 flex justify-center gap-2">
          <Link className={buttonVariants()} to={me.data ? homePathFor(me.data) : '/'}>
            Back to safety
          </Link>
        </div>
      </section>
    </main>
  )
}
