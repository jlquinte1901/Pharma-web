import { Navigate, Route, Routes } from 'react-router-dom'
import {
  RequireAuth,
  RequireGuest,
  RequireOrgMembership,
  RequireTwoFactor,
} from '@/shared/domain/session/guards'
import { PortalLayout } from '@/areas/portal/components/PortalLayout'
import { AcceptInvitationPage } from '@/areas/portal/pages/AcceptInvitationPage'
import { ForgotPasswordPage } from '@/areas/portal/pages/ForgotPasswordPage'
import { LoginPage } from '@/areas/portal/pages/LoginPage'
import { ResetPasswordPage } from '@/areas/portal/pages/ResetPasswordPage'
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
          <Route index element={<WorkspaceEntryPage />} />

          <Route element={<RequireOrgMembership />}>
            <Route path="organizations/:organizationId" element={<WorkspaceOrganizationPage />} />
            <Route element={<PortalLayout />}>
              <Route
                path="organizations/:organizationId/branches/:branchId"
                element={<WorkspacePage />}
              />
            </Route>
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={routes.portal} replace />} />
    </Routes>
  )
}
