import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth, RequirePlatformAdmin, RequireTwoFactor } from '@/shared/domain/session/guards'
import { AdminDashboardPage } from '@/areas/admin/pages/AdminDashboardPage'
import { routes } from '@/shared/lib/routes'

export default function AdminArea() {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<RequireTwoFactor />}>
          <Route element={<RequirePlatformAdmin />}>
            <Route index element={<AdminDashboardPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={routes.admin} replace />} />
    </Routes>
  )
}
