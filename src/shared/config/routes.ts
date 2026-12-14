export const routes = {
  home: '/',
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  twoFactorChallenge: '/two-factor-challenge',
  acceptInvitation: '/accept-invite',
  security: '/security/two-factor',
  tenant: '/app',
  admin: '/admin',
} as const

export function organizationPath(organizationId: string): string {
  return `${routes.tenant}/organizations/${organizationId}`
}

export function workspacePath(organizationId: string, branchId: string): string {
  return `${organizationPath(organizationId)}/branches/${branchId}`
}
