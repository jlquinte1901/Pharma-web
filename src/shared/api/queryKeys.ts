export const queryKeys = {
  me: ['me'] as const,
  publicConfig: ['public-config'] as const,
  publicSearch: (params: unknown) => ['public-search', params] as const,
  publicBranch: (branchId: string, medicineId: string | null) =>
    ['public-branch', branchId, medicineId] as const,
  medicineSuggestions: (query: string) => ['public-medicine-suggestions', query] as const,
  recoveryCodes: ['auth', 'recovery-codes'] as const,
  organizations: ['organizations'] as const,
  organization: (organizationId: string) => ['organizations', organizationId] as const,
  branches: (organizationId: string) => ['organizations', organizationId, 'branches'] as const,
  branch: (organizationId: string, branchId: string) =>
    ['organizations', organizationId, 'branches', branchId] as const,
  inventoryPrefix: (organizationId: string, branchId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'inventory'] as const,
  inventoryList: (organizationId: string, branchId: string, params: unknown) =>
    ['organizations', organizationId, 'branches', branchId, 'inventory', params] as const,
  inventoryItem: (organizationId: string, branchId: string, itemId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'inventory', itemId] as const,
  inventoryMovements: (organizationId: string, branchId: string, itemId: string, params: unknown) =>
    [
      'organizations',
      organizationId,
      'branches',
      branchId,
      'inventory',
      itemId,
      'movements',
      params,
    ] as const,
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
