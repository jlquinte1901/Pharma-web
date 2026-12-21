import { Navigate, Route, Routes } from 'react-router-dom'
import {
  RequireAuth,
  RequireGuest,
  RequireOrgMembership,
  RequireTwoFactor,
} from '@/shared/domain/session/guards'
import { PortalLayout } from '@/areas/portal/components/PortalLayout'
import { AcceptInvitationPage } from '@/areas/portal/pages/AcceptInvitationPage'
import { AuditLogPage } from '@/areas/portal/pages/AuditLogPage'
import { BranchCreatePage } from '@/areas/portal/pages/BranchCreatePage'
import { BranchEditPage } from '@/areas/portal/pages/BranchEditPage'
import { BranchesPage } from '@/areas/portal/pages/BranchesPage'
import { CatalogSuggestionsPage } from '@/areas/portal/pages/CatalogSuggestionsPage'
import { ForgotPasswordPage } from '@/areas/portal/pages/ForgotPasswordPage'
import { ImportHistoryPage } from '@/areas/portal/pages/ImportHistoryPage'
import { ImportWizardPage } from '@/areas/portal/pages/ImportWizardPage'
import { InventoryCreatePage } from '@/areas/portal/pages/InventoryCreatePage'
import { InventoryEditPage } from '@/areas/portal/pages/InventoryEditPage'
import { InventoryListPage } from '@/areas/portal/pages/InventoryListPage'
import { LoginPage } from '@/areas/portal/pages/LoginPage'
import { NeedsUpdateDashboardPage } from '@/areas/portal/pages/NeedsUpdateDashboardPage'
import { OnboardingWizardPage } from '@/areas/portal/pages/OnboardingWizardPage'
import { ResetPasswordPage } from '@/areas/portal/pages/ResetPasswordPage'
import { ReportsPage } from '@/areas/portal/pages/ReportsPage'
import { StaffPage } from '@/areas/portal/pages/StaffPage'
import { TwoFactorChallengePage } from '@/areas/portal/pages/TwoFactorChallengePage'
import { TwoFactorSetupPage } from '@/areas/portal/pages/TwoFactorSetupPage'
import { WorkspaceEntryPage } from '@/areas/portal/pages/WorkspaceEntryPage'
import { WorkspaceOrganizationPage } from '@/areas/portal/pages/WorkspaceOrganizationPage'
import { WorkspacePage } from '@/areas/portal/pages/WorkspacePage'
import { routes } from '@/shared/lib/routes'

export default function PortalArea() {
  return (
    <Routes>
      <Route element={<RequireGuest />}>
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="two-factor-challenge" element={<TwoFactorChallengePage />} />
      </Route>

      <Route path="accept-invite" element={<AcceptInvitationPage />} />
      <Route path="accept-invite/:token" element={<AcceptInvitationPage />} />

      <Route element={<RequireAuth />}>
        <Route path="security/two-factor" element={<TwoFactorSetupPage />} />

        <Route element={<RequireTwoFactor />}>
          <Route path="onboarding" element={<OnboardingWizardPage />} />
          <Route index element={<WorkspaceEntryPage />} />

          <Route element={<RequireOrgMembership />}>
            <Route element={<PortalLayout />}>
              <Route
                path="organizations/:organizationId/dashboard"
                element={<NeedsUpdateDashboardPage />}
              />
              <Route path="organizations/:organizationId/staff" element={<StaffPage />} />
              <Route path="organizations/:organizationId/reports" element={<ReportsPage />} />
              <Route
                path="organizations/:organizationId/catalog-suggestions"
                element={<CatalogSuggestionsPage />}
              />
              <Route path="organizations/:organizationId/audit-logs" element={<AuditLogPage />} />
              <Route path="organizations/:organizationId/branches" element={<BranchesPage />} />
              <Route
                path="organizations/:organizationId/branches/new"
                element={<BranchCreatePage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/edit"
                element={<BranchEditPage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId"
                element={<WorkspacePage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/inventory"
                element={<InventoryListPage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/inventory/new"
                element={<InventoryCreatePage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/inventory/:itemId"
                element={<InventoryEditPage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/imports"
                element={<ImportHistoryPage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/imports/new"
                element={<ImportWizardPage />}
              />
              <Route
                path="organizations/:organizationId/branches/:branchId/imports/:importId"
                element={<ImportWizardPage />}
              />
            </Route>

            <Route path="organizations/:organizationId" element={<WorkspaceOrganizationPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={routes.portal} replace />} />
    </Routes>
  )
}
