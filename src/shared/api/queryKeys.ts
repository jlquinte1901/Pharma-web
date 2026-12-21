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
  imports: (organizationId: string, branchId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'imports'] as const,
  importList: (organizationId: string, branchId: string, params: unknown) =>
    ['organizations', organizationId, 'branches', branchId, 'imports', 'list', params] as const,
  importDetail: (organizationId: string, branchId: string, importId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'imports', 'detail', importId] as const,
  importRowsPrefix: (organizationId: string, branchId: string, importId: string) =>
    [
      'organizations',
      organizationId,
      'branches',
      branchId,
      'imports',
      'detail',
      importId,
      'rows',
    ] as const,
  importRows: (organizationId: string, branchId: string, importId: string, params: unknown) =>
    [
      'organizations',
      organizationId,
      'branches',
      branchId,
      'imports',
      'detail',
      importId,
      'rows',
      params,
    ] as const,
  importTemplates: (organizationId: string, branchId: string) =>
    ['organizations', organizationId, 'branches', branchId, 'import-templates'] as const,
  membersPrefix: (organizationId: string) => ['organizations', organizationId, 'members'] as const,
  members: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'members', params] as const,
  invitationsPrefix: (organizationId: string) =>
    ['organizations', organizationId, 'invitations'] as const,
  invitations: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'invitations', params] as const,
  reports: (organizationId: string) => ['organizations', organizationId, 'reports'] as const,
  reportSummary: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'reports', 'summary', params] as const,
  reportLowStock: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'reports', 'low-stock', params] as const,
  reportStaleItems: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'reports', 'stale-items', params] as const,
  reportMovements: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'reports', 'movements', params] as const,
  reportStaffActivity: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'reports', 'staff-activity', params] as const,
  auditLogs: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'audit-logs', params] as const,
  catalogSuggestionsPrefix: (organizationId: string) =>
    ['organizations', organizationId, 'catalog-suggestions'] as const,
  catalogSuggestions: (organizationId: string, params: unknown) =>
    ['organizations', organizationId, 'catalog-suggestions', params] as const,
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
