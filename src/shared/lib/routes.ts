export const routes = {
  home: '/',
  forbidden: '/forbidden',
  portal: '/portal',
  login: '/portal/login',
  forgotPassword: '/portal/forgot-password',
  resetPassword: '/portal/reset-password',
  twoFactorChallenge: '/portal/two-factor-challenge',
  acceptInvitation: '/portal/accept-invite',
  security: '/portal/security/two-factor',
  tenant: '/portal',
  admin: '/admin',
} as const

export function acceptInvitationPath(token: string): string {
  return `${routes.acceptInvitation}/${encodeURIComponent(token)}`
}

export function organizationPath(organizationId: string): string {
  return `${routes.portal}/organizations/${organizationId}`
}

export function workspacePath(organizationId: string, branchId: string): string {
  return `${organizationPath(organizationId)}/branches/${branchId}`
}
