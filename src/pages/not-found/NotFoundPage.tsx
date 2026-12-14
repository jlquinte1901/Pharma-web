import { Link } from 'react-router-dom'
import { routes } from '@/shared/config/routes'
import { buttonVariants } from '@/shared/ui/button'

export function NotFoundPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/30 px-6">
      <section className="text-center">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="mt-2 text-2xl font-semibold">Page not found</h1>
        <Link className={buttonVariants({ className: 'mt-6' })} to={routes.home}>
          Back to search
        </Link>
      </section>
    </main>
  )
}
