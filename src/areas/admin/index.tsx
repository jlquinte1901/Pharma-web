import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth, RequirePlatformAdmin, RequireTwoFactor } from '@/shared/domain/session/guards'
import { AdminLayout } from '@/areas/admin/components/AdminLayout'
import { AdminBranchesPage } from '@/areas/admin/pages/AdminBranchesPage'
import { AdminCatalogPage } from '@/areas/admin/pages/AdminCatalogPage'
import { AdminDashboardPage } from '@/areas/admin/pages/AdminDashboardPage'
import { AdminOrganizationsPage } from '@/areas/admin/pages/AdminOrganizationsPage'
import { AdminReportsPage } from '@/areas/admin/pages/AdminReportsPage'
import { AdminSettingsPage } from '@/areas/admin/pages/AdminSettingsPage'
import { AdminSuggestionsPage } from '@/areas/admin/pages/AdminSuggestionsPage'
import { routes } from '@/shared/lib/routes'

export default function AdminArea() {
  return (
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<RequireTwoFactor />}>
          <Route element={<RequirePlatformAdmin />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminDashboardPage />} />
              <Route path="organizations" element={<AdminOrganizationsPage />} />
              <Route path="branches" element={<AdminBranchesPage />} />
              <Route path="catalog" element={<AdminCatalogPage />} />
              <Route path="suggestions" element={<AdminSuggestionsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to={routes.admin} replace />} />
    </Routes>
  )
}
