import type { AvailabilityValue } from '@/shared/ui/availability-badge'
import type { FreshnessValue } from '@/shared/ui/freshness-label'

export type InventoryItem = {
  id: string
  local_name: string
  sku: string | null
  medicine: { id: string; label: string } | null
  product: { id: string; brand_name: string } | null
  match_status: 'unmatched' | 'suggested' | 'confirmed'
  quantity: number
  unit: string
  low_stock_threshold: number | null
  price: { amount: string | null; currency: string } | null
  availability_mode: 'quantity' | 'status_only'
  availability: AvailabilityValue | null
  is_published: boolean
  freshness: FreshnessValue
  last_stock_confirmed_at: string | null
  not_in_latest_snapshot_at: string | null
  created_at: string | null
  updated_at: string | null
}

export type InventoryListQuery = {
  search?: string
  match_status?: 'unmatched' | 'suggested' | 'confirmed'
  low_stock?: boolean
  published?: boolean
  freshness?: FreshnessValue
  sort?:
    | 'local_name'
    | '-local_name'
    | 'quantity'
    | '-quantity'
    | 'last_stock_confirmed_at'
    | '-last_stock_confirmed_at'
  page?: number
  per_page?: number
}

export type InventoryItemPayload = {
  local_name?: string
  sku?: string | null
  unit?: string
  quantity?: number
  price?: string | null
  low_stock_threshold?: number | null
  availability_mode?: 'quantity' | 'status_only'
  manual_status?: 'in_stock' | 'low' | 'out_of_stock' | null
  medicine_id?: string | null
  product_id?: string | null
}

export type MedicineMatchCandidate = {
  medicine_id: string
  product_id: string | null
  label: string
  generic_name: string
  strength: string
  dosage_form: string
  brands: string[]
  score: number
}

export type CatalogMedicine = {
  id: string
  generic_name: string
  label: string
  strength: string
  dosage_form: string
  status: string
  is_prescription_only: boolean | null
  products?: Array<{ id: string; brand_name: string }>
}

export type GeocodeResult = {
  label: string
  lat: number
  lng: number
  type: string | null
  place_id: string | null
}
