export const queryKeys = {
  me: ['me'] as const,
  publicConfig: ['public-config'] as const,
  recoveryCodes: ['auth', 'recovery-codes'] as const,
  organizations: ['organizations'] as const,
  branches: (organizationId: string) => ['organizations', organizationId, 'branches'] as const,
} as const
