import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ForbiddenPage } from '@/app/pages/ForbiddenPage'
import { NotFoundPage } from '@/app/pages/NotFoundPage'
import { routes } from '@/shared/lib/routes'

const CustomerArea = lazy(() => import('@/areas/customer'))
const PortalArea = lazy(() => import('@/areas/portal'))
const AdminArea = lazy(() => import('@/areas/admin'))

function AreaLoading() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Loading…</p>
    </main>
  )
}

function LegacyRedirect({ to }: { to: string }) {
  const location = useLocation()

  return <Navigate to={{ pathname: to, search: location.search }} replace />
}

export function AppRouter() {
  return (
    <Suspense fallback={<AreaLoading />}>
      <Routes>
        <Route path="/*" element={<CustomerArea />} />
        <Route path={routes.forbidden} element={<ForbiddenPage />} />
        <Route path="/portal/*" element={<PortalArea />} />
        <Route path="/admin/*" element={<AdminArea />} />

        <Route path="/login" element={<LegacyRedirect to={routes.login} />} />
        <Route path="/forgot-password" element={<LegacyRedirect to={routes.forgotPassword} />} />
        <Route path="/reset-password" element={<LegacyRedirect to={routes.resetPassword} />} />
        <Route
          path="/two-factor-challenge"
          element={<LegacyRedirect to={routes.twoFactorChallenge} />}
        />
        <Route path="/security/two-factor" element={<LegacyRedirect to={routes.security} />} />
        <Route path="/accept-invite" element={<LegacyRedirect to={routes.acceptInvitation} />} />
        <Route
          path="/accept-invitation"
          element={<LegacyRedirect to={routes.acceptInvitation} />}
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
