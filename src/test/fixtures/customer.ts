import type {
  BranchDetail,
  MedicineSuggestion,
  PublicBranch,
  PublicMedicine,
  SearchResponse,
  SearchResult,
} from '@/areas/customer/model/discovery/types'

export const DEFAULT_DISCLAIMER =
  'Availability is reported by pharmacies and may have changed. Please call to confirm.'

export function buildBranch(overrides: Partial<PublicBranch> = {}): PublicBranch {
  return {
    id: 'branch-1',
    name: 'Demo Pharmacy - Downtown',
    organization_name: 'Demo Pharmacy',
    status: 'active',
    address: {
      line_1: 'Demo Street',
      line_2: null,
      barangay: 'Poblacion',
      city_municipality: 'Cagayan de Oro',
      province: 'Misamis Oriental',
      postal_code: '9000',
      country: 'PH',
    },
    location: { lat: 8.4851, lng: 124.6472 },
    phone: '+639170000000',
    location_verification: 'declared',
    hours: [
      { day_of_week: 1, opens_at: '08:00', closes_at: '18:00', is_closed: false },
      { day_of_week: 2, opens_at: '08:00', closes_at: '18:00', is_closed: false },
      { day_of_week: 3, opens_at: '08:00', closes_at: '18:00', is_closed: false },
      { day_of_week: 4, opens_at: '08:00', closes_at: '18:00', is_closed: false },
      { day_of_week: 5, opens_at: '08:00', closes_at: '18:00', is_closed: false },
      { day_of_week: 6, opens_at: '08:00', closes_at: '12:00', is_closed: false },
      { day_of_week: 7, opens_at: null, closes_at: null, is_closed: true },
    ],
    is_open_now: true,
    ...overrides,
  }
}

export function buildMedicine(overrides: Partial<PublicMedicine> = {}): PublicMedicine {
  return {
    id: 'med-paracetamol-500',
    generic_name: 'Paracetamol',
    label: 'Paracetamol 500 mg tablet',
    strength: '500 mg',
    dosage_form: 'tablet',
    ...overrides,
  }
}

export function buildSuggestion(overrides: Partial<MedicineSuggestion> = {}): MedicineSuggestion {
  return {
    medicine_id: 'med-paracetamol-500',
    label: 'Paracetamol 500 mg tablet',
    generic_name: 'Paracetamol',
    strength: '500 mg',
    dosage_form: 'tablet',
    brands: ['Biogesic'],
    ...overrides,
  }
}

export function buildSearchResult(overrides: Partial<SearchResult> = {}): SearchResult {
  return {
    branch: buildBranch(),
    medicine: buildMedicine(),
    product: {
      id: 'product-biogesic',
      brand_name: 'Biogesic',
      pack_size: 10,
      pack_unit: 'tablet',
      pack_label: '10 tablets',
    },
    listing: {
      id: 'listing-1',
      branch_id: 'branch-1',
      medicine_id: 'med-paracetamol-500',
      product_id: 'product-biogesic',
      availability: 'in_stock',
      price: { amount: '3.50', currency: 'PHP' },
      last_stock_confirmed_at: '2026-12-20T06:00:00Z',
      published_at: '2026-12-19T00:00:00Z',
    },
    rank_tier: 1,
    availability: 'in_stock',
    freshness: 'fresh',
    distance_km: 1.24,
    last_confirmed_at: '2026-12-20T06:00:00Z',
    price: { amount: '3.50', currency: 'PHP' },
    is_open_now: true,
    ...overrides,
  }
}

export function buildSearchResponse(
  results: SearchResult[],
  overrides: Partial<SearchResponse> = {},
): SearchResponse {
  return {
    data: results,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: 1,
      from: results.length > 0 ? 1 : null,
      last_page: 1,
      per_page: 50,
      to: results.length > 0 ? results.length : null,
      total: results.length,
    },
    generated_at: '2026-12-20T08:15:30Z',
    disclaimer: DEFAULT_DISCLAIMER,
    ...overrides,
  }
}

export function buildBranchDetail(overrides: Partial<BranchDetail> = {}): BranchDetail {
  return {
    ...buildBranch(),
    medicine: buildMedicine(),
    product: {
      id: 'product-biogesic',
      brand_name: 'Biogesic',
      pack_size: 10,
      pack_unit: 'tablet',
      pack_label: '10 tablets',
    },
    listing: {
      id: 'listing-1',
      branch_id: 'branch-1',
      medicine_id: 'med-paracetamol-500',
      product_id: 'product-biogesic',
      availability: 'in_stock',
      price: { amount: '3.50', currency: 'PHP' },
      last_stock_confirmed_at: '2026-12-20T06:00:00Z',
      published_at: '2026-12-19T00:00:00Z',
    },
    availability: 'in_stock',
    freshness: 'fresh',
    last_confirmed_at: '2026-12-20T06:00:00Z',
    price: { amount: '3.50', currency: 'PHP' },
    ...overrides,
  }
}
