import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import type { MovementType } from '@/areas/portal/model/inventory/stock'
import type { UserSummary } from '@/areas/portal/model/staff/types'

export type ReportSummary = {
  items: number
  published_items: number
  low_stock_items: number
  out_of_stock_items: number
  stale_items: number
  branches: number
  members: number
  pending_invitations: number
  movements_today: number
  generated_at: string
}

export type ReportBranchSummary = {
  id: string
  name: string
  status?: string
  city_municipality?: string | null
  province?: string | null
  verification_status?: string
}

export type ReportItem = InventoryItem & {
  branch: ReportBranchSummary
}

export type ReportMovementType = MovementType | 'import'

export type ReportMovement = {
  id: string
  type: ReportMovementType
  quantity_delta: number
  quantity_after: number
  reason: string | null
  item: { id: string; local_name: string }
  branch: ReportBranchSummary
  user: UserSummary | null
  created_at: string | null
}

export type AuditLogEntry = {
  id: string
  action: string
  actor: UserSummary | null
  subject_type: string | null
  subject_id: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  ip_address: string | null
  user_agent: string | null
  created_at: string | null
}

export type CatalogSuggestionStatus = 'pending' | 'approved' | 'rejected' | 'merged'

export type CatalogSuggestion = {
  id: string
  proposed_data: Record<string, unknown>
  status: CatalogSuggestionStatus
  organization?: { id: string; name: string; status: string }
  submitted_by: UserSummary | null
  resolved_by?: UserSummary | null
  resolved_to_medicine: {
    medicine_id?: string
    label: string
    generic_name: string
    strength: string
    dosage_form: string
    brands?: string[]
  } | null
  created_at: string | null
  updated_at: string | null
}

export type CatalogSuggestionPayload = {
  proposed_name: string
  strength: string
  dosage_form: string
  brand?: string | null
  notes?: string | null
}

export type ReportFilter = {
  branch_id?: string
  from?: string
  to?: string
  action?: string
  page?: number
  per_page?: number
}

export const SUGGESTION_STATUS_META: Record<
  CatalogSuggestionStatus,
  { label: string; className: string }
> = {
  pending: { label: 'Pending review', className: 'bg-status-low/10 text-status-low' },
  approved: { label: 'Approved', className: 'bg-status-in-stock/10 text-status-in-stock' },
  rejected: { label: 'Rejected', className: 'bg-status-out/10 text-status-out' },
  merged: { label: 'Merged', className: 'bg-primary/10 text-primary' },
}

const ACTION_LABELS: Record<string, string> = {
  'inventory.adjusted': 'Stock adjusted',
  'inventory.confirmed': 'Stock confirmed',
  'inventory.created': 'Inventory item created',
  'inventory.updated': 'Inventory item updated',
  'inventory.archived': 'Inventory item archived',
  'inventory.published': 'Inventory published',
  'inventory.unpublished': 'Inventory unpublished',
  'inventory.matched': 'Inventory item matched',
  'import.uploaded': 'Import uploaded',
  'import.previewed': 'Import previewed',
  'import.completed': 'Import completed',
  'import.failed': 'Import failed',
  'import.cancelled': 'Import cancelled',
  'import.row_matched': 'Import row matched',
  'staff.invited': 'Staff invited',
  'invitation.revoked': 'Invitation revoked',
  'membership.created': 'Member added',
  'membership.updated': 'Member updated',
  'membership.removed': 'Member removed',
  'catalog_suggestion.submitted': 'Catalog suggestion submitted',
}

export function reportActionLabel(action: string): string {
  const known = ACTION_LABELS[action]

  if (known) {
    return known
  }

  const spaced = action.replace(/[._]/g, ' ').trim()

  return spaced.length > 0 ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : action
}

export function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined) {
    return '—'
  }

  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export function suggestionText(suggestion: CatalogSuggestion, key: string, fallback = '—'): string {
  const value = suggestion.proposed_data[key]

  if (value === null || value === undefined || value === '') {
    return fallback
  }

  return String(value)
}
