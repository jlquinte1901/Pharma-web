export const queryKeys = {
  me: ['me'] as const,
  publicConfig: ['public-config'] as const,
  recoveryCodes: ['auth', 'recovery-codes'] as const,
  organizations: ['organizations'] as const,
  organization: (organizationId: string) => ['organizations', organizationId] as const,
  branches: (organizationId: string) => ['organizations', organizationId, 'branches'] as const,
  branch: (organizationId: string, branchId: string) =>
    ['organizations', organizationId, 'branches', branchId] as const,
  inventoryList: (organizationId: string, branchId: string, params: unknown) =>
    ['organizations', organizationId, 'branches', branchId, 'inventory', params] as const,
  inventoryItem: (organizationId: string, branchId: string, itemId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'inventory', itemId] as const,
  matchCandidates: (organizationId: string, branchId: string, itemId: string, q: string) =>
    [
      'organizations',
      organizationId,
      'branches',
      branchId,
      'inventory',
      itemId,
      'candidates',
      q,
    ] as const,
  catalogMedicines: (organizationId: string, q: string) =>
    ['organizations', organizationId, 'catalog', 'medicines', q] as const,
} as const
