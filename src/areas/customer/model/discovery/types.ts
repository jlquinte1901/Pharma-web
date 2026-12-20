export type AvailabilityValue = 'in_stock' | 'low' | 'out_of_stock' | 'not_listed'

export type FreshnessValue = 'fresh' | 'overdue' | 'unknown'

export type PublicBranchHour = {
  day_of_week: number
  opens_at: string | null
  closes_at: string | null
  is_closed: boolean
}

export type PublicBranchAddress = {
  line_1: string
  line_2: string | null
  barangay: string | null
  city_municipality: string
  province: string
  postal_code: string | null
  country: string
}

export type PublicBranch = {
  id: string
  name: string
  organization_name: string
  status: 'pending' | 'active' | 'suspended'
  address: PublicBranchAddress
  location: { lat: number | null; lng: number | null } | null
  phone: string | null
  location_verification: 'declared' | 'verified'
  hours: PublicBranchHour[]
  is_open_now: boolean | null
}

export type PublicMedicine = {
  id: string
  generic_name: string
  label: string
  strength: string
  dosage_form: string
}

export type PublicProduct = {
  id: string
  brand_name: string
  pack_size: number | null
  pack_unit: string | null
  pack_label: string
}

export type PublicListing = {
  id: string
  branch_id: string
  medicine_id: string
  product_id: string | null
  availability: 'in_stock' | 'low' | 'out_of_stock'
  price: { amount: string | null; currency: 'PHP' } | null
  last_stock_confirmed_at: string | null
  published_at: string
}

export type PublicPrice = {
  amount: string
  currency: string
}

export type SearchResult = {
  branch: PublicBranch
  medicine: PublicMedicine
  product: PublicProduct | null
  listing: PublicListing | null
  rank_tier: number
  availability: string
  freshness: FreshnessValue | null
  distance_km: number
  last_confirmed_at: string | null
  price: PublicPrice | null
  is_open_now: boolean | null
}

export type SearchResponse = {
  data: SearchResult[]
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    current_page: number
    from: number | null
    last_page: number
    per_page: number
    to: number | null
    total: number
  }
  generated_at: string
  disclaimer: string
}

export type MedicineSuggestion = {
  medicine_id: string
  label: string
  generic_name: string
  strength: string
  dosage_form: string
  brands: string[]
}

export type BranchDetail = PublicBranch & {
  medicine?: PublicMedicine
  product?: PublicProduct | null
  listing?: PublicListing | null
  availability?: string
  freshness?: FreshnessValue | null
  last_confirmed_at?: string | null
  price?: PublicPrice | null
}

export type BranchDetailResponse = {
  data: BranchDetail
  generated_at: string
  disclaimer: string
}

export type GeocodeResult = {
  label: string
  lat: number
  lng: number
  type: string | null
  place_id: string | null
}

export type PublicSearchQuery = {
  q: string
  strength?: string | null
  dosage_form?: string | null
  lat?: number | null
  lng?: number | null
  area?: string | null
  radius_km?: number
  page?: number
  per_page?: number
}
