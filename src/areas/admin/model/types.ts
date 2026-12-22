export type AdminOrganization = {
  id: string
  name: string
  status: 'pending' | 'active' | 'suspended'
  declared_business_name: string | null
  declared_address: string | null
  declared_phone: string | null
  declared_email: string | null
  branches_count: number
  members_count: number
  inventory_items_count: number
  created_at: string | null
  updated_at: string | null
}

export type AdminBranch = {
  id: string
  organization_id: string
  name: string
  status: 'pending' | 'active' | 'suspended'
  address: {
    line_1: string
    line_2: string | null
    barangay: string | null
    city_municipality: string
    province: string
    postal_code: string | null
    country: string
  }
  phone: string | null
  location: { lat: number | null; lng: number | null } | null
  location_source: string | null
  location_confirmed_at: string | null
  verification_status: 'declared' | 'verified'
  hours: Array<{
    day_of_week: number
    opens_at: string | null
    closes_at: string | null
    is_closed: boolean
  }>
  created_at: string | null
  updated_at: string | null
  organization: { id: string; name: string; status: string }
  inventory_items_count: number
  published_items_count: number
  assigned_staff_count: number
}

export type AdminProduct = {
  id: string
  medicine_id: string
  brand_name: string
  manufacturer: string | null
  pack_size: number | null
  pack_unit: string | null
  pack_label: string
  barcode: string | null
  status: 'active' | 'deprecated'
}

export type AdminMedicine = {
  id: string
  generic_name: string
  label: string
  strength: string
  dosage_form: string
  status: 'active' | 'deprecated'
  is_prescription_only: boolean | null
  ingredients: Array<{
    name: string
    strength_value: number
    strength_unit: string
    strength: string
  }>
  products: AdminProduct[]
  aliases: string[]
  created_at: string | null
  updated_at: string | null
}

export type AdminAlias = {
  id: string
  alias: string
  normalized_alias: string
  status: 'pending' | 'approved' | 'rejected'
  source: 'admin' | 'import' | 'pharmacy'
  medicine: {
    medicine_id?: string
    label: string
    generic_name: string
    strength: string
    dosage_form: string
  } | null
  product: { id: string; brand_name: string; medicine_id: string } | null
  created_at: string | null
  updated_at: string | null
}

export type AdminSuggestion = {
  id: string
  proposed_data: Record<string, unknown>
  status: 'pending' | 'approved' | 'rejected' | 'merged'
  organization?: { id: string; name: string; status: string }
  submitted_by: { id: string; name: string; email: string } | null
  resolved_by?: { id: string; name: string; email: string } | null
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

export type AdminSummary = {
  organizations: { total: number; active: number; pending: number; suspended: number }
  branches: { total: number; active: number; unverified: number }
  users: number
  memberships: number
  catalog: {
    medicines: number
    products: number
    pending_aliases: number
    pending_suggestions: number
  }
  inventory: { items: number; published_items: number; unmatched_items: number }
  discovery: { searches_today: number; searches_last_7_days: number }
  imports: { completed: number; failed: number }
  generated_at: string
}

export type AdminDataQuality = {
  pending_organizations: number
  unverified_branches: number
  pending_aliases: number
  pending_catalog_suggestions: number
  unmatched_inventory_items: number
  duplicate_inventory_groups: number
  duplicates: Array<{
    branch_id: string
    normalized_name: string
    unit: string
    item_count: number
  }>
  generated_at: string
}

export type PlatformSettings = {
  freshness: { fresh_hours: number; unknown_after_hours: number }
  radius: { options: number[]; max_km: number }
  disclaimer: string
}

export type AdminListParams = {
  search?: string
  status?: string
  page?: number
  per_page?: number
  organization_id?: string
  verification_status?: string
  dosage_form?: string
  medicine_id?: string
}

export function suggestionField(suggestion: AdminSuggestion, key: string): string {
  const value = suggestion.proposed_data[key]

  return value === null || value === undefined || value === '' ? '—' : String(value)
}

export function formatAdminDate(value: string | null | undefined): string {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}
