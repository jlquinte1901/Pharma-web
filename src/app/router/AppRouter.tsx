import { Route, Routes } from 'react-router-dom'
import { RequireGuest, RequirePlatformAdmin, RequireSession, RequireTwoFactor } from '@/app/router/guards'
import { AcceptInvitationPage } from '@/pages/accept-invitation/AcceptInvitationPage'
import { AdminDashboardPage } from '@/pages/admin-dashboard/AdminDashboardPage'
import { ForgotPasswordPage } from '@/pages/forgot-password/ForgotPasswordPage'
import { LoginPage } from '@/pages/login/LoginPage'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import { PublicSearchPage } from '@/pages/public-search/PublicSearchPage'
import { ResetPasswordPage } from '@/pages/reset-password/ResetPasswordPage'
import { TwoFactorChallengePage } from '@/pages/two-factor-challenge/TwoFactorChallengePage'
import { TwoFactorSetupPage } from '@/pages/two-factor-setup/TwoFactorSetupPage'
import { WorkspaceEntryPage } from '@/pages/tenant-dashboard/WorkspaceEntryPage'
import { WorkspaceOrganizationPage } from '@/pages/tenant-dashboard/WorkspaceOrganizationPage'
import { WorkspacePage } from '@/pages/tenant-dashboard/WorkspacePage'
import { routes } from '@/shared/config/routes'

export function AppRouter() {
  return (
    <Routes>
      <Route path={routes.home} element={<PublicSearchPage />} />
      <Route path={routes.acceptInvitation} element={<AcceptInvitationPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

      <Route element={<RequireGuest />}>
        <Route path={routes.login} element={<LoginPage />} />
        <Route path={routes.forgotPassword} element={<ForgotPasswordPage />} />
        <Route path={routes.resetPassword} element={<ResetPasswordPage />} />
        <Route path={routes.twoFactorChallenge} element={<TwoFactorChallengePage />} />
      </Route>

      <Route element={<RequireSession />}>
        <Route path={routes.security} element={<TwoFactorSetupPage />} />
      </Route>

      <Route element={<RequireSession />}>
        <Route element={<RequireTwoFactor />}>
          <Route path={routes.tenant} element={<WorkspaceEntryPage />} />
          <Route
            path={`${routes.tenant}/organizations/:organizationId`}
            element={<WorkspaceOrganizationPage />}
          />
          <Route
            path={`${routes.tenant}/organizations/:organizationId/branches/:branchId`}
            element={<WorkspacePage />}
          />

          <Route element={<RequirePlatformAdmin />}>
            <Route path={routes.admin} element={<AdminDashboardPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
