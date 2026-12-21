import type { Branch } from '@/areas/portal/model/branch/types'
import type { StockAdjustmentResult, StockMovement } from '@/areas/portal/model/inventory/stock'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import type { Paginated } from '@/shared/api/types'

export function buildPortalBranch(overrides: Partial<Branch> = {}): Branch {
  return {
    id: 'branch-1',
    organization_id: 'org-a',
    name: 'Demo Pharmacy - Downtown',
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
    phone: '+639170000000',
    location: { lat: 8.4851, lng: 124.6472 },
    location_source: 'pin_adjusted',
    location_confirmed_at: '2026-12-01T00:00:00Z',
    verification_status: 'declared',
    hours: [],
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  }
}

export function buildInventoryItem(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: 'item-1',
    local_name: 'Paracetamol 500 mg tablet',
    sku: 'PARA-500',
    medicine: { id: 'med-paracetamol-500', label: 'Paracetamol 500 mg tablet' },
    product: { id: 'product-biogesic', brand_name: 'Biogesic' },
    match_status: 'confirmed',
    quantity: 10,
    unit: 'tablet',
    low_stock_threshold: 5,
    price: { amount: '3.50', currency: 'PHP' },
    availability_mode: 'quantity',
    availability: 'in_stock',
    is_published: true,
    freshness: 'fresh',
    last_stock_confirmed_at: '2026-12-20T08:00:00Z',
    not_in_latest_snapshot_at: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-20T08:00:00Z',
    ...overrides,
  }
}

export function buildMovement(overrides: Partial<StockMovement> = {}): StockMovement {
  return {
    id: 'movement-1',
    type: 'receipt',
    quantity_delta: 5,
    quantity_after: 15,
    reason: 'Delivery INV-1',
    created_at: '2026-12-20T09:00:00Z',
    ...overrides,
  }
}

export function buildAdjustmentResult(
  overrides: {
    movement?: Partial<StockMovement>
    item?: Partial<InventoryItem>
  } = {},
): StockAdjustmentResult {
  return {
    movement: buildMovement(overrides.movement),
    item: buildInventoryItem(overrides.item),
  }
}

export function buildPaginated<T>(
  rows: T[],
  overrides: Partial<Paginated<T>['meta']> = {},
): Paginated<T> {
  return {
    data: rows,
    links: { first: null, last: null, prev: null, next: null },
    meta: {
      current_page: 1,
      from: rows.length > 0 ? 1 : null,
      last_page: 1,
      per_page: 100,
      to: rows.length > 0 ? rows.length : null,
      total: rows.length,
      ...overrides,
    },
  }
}
