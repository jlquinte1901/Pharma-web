import { Link } from 'react-router-dom'
import { routes } from '@/shared/lib/routes'

/**
 * Public customer header. Search is anonymous by design (like a maps app):
 * no sign-in prompt and no pharmacy-portal buttons are shown to customers.
 */
export function CustomerHeader() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-3 sm:px-6">
        <Link to={routes.home} className="min-w-0" aria-label="PharmaSpot home">
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">PharmaSpot</p>
          <p className="text-sm font-semibold sm:text-base">Find a pharmacy near you</p>
        </Link>
      </div>
    </header>
  )
}
