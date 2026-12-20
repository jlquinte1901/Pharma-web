import { describe, expect, it } from 'vitest'
import {
  isPublishable,
  matchWarnings,
  parseLocalIdentity,
} from '@/areas/portal/model/inventory/matching'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'

function item(overrides: Partial<InventoryItem> = {}): InventoryItem {
  return {
    id: 'item-1',
    local_name: 'Paracetamol 500 mg tablet',
    sku: null,
    medicine: { id: 'med-1', label: 'Paracetamol 500 mg tablet' },
    product: null,
    match_status: 'confirmed',
    quantity: 10,
    unit: 'tablet',
    low_stock_threshold: 5,
    price: null,
    availability_mode: 'quantity',
    availability: 'in_stock',
    is_published: false,
    freshness: 'fresh',
    last_stock_confirmed_at: null,
    not_in_latest_snapshot_at: null,
    created_at: null,
    updated_at: null,
    ...overrides,
  }
}

describe('catalog matching helpers', () => {
  it('parses strength and dosage form from the local item name', () => {
    expect(parseLocalIdentity('Paracetamol 500mg Tablet')).toEqual({
      strength: '500mg',
      form: 'tablet',
    })
  })

  it('warns when strength or form differs from the suggestion', () => {
    expect(
      matchWarnings('Paracetamol 500 mg tablet', {
        strength: '250 mg',
        dosage_form: 'capsule',
      }),
    ).toEqual([
      'Strength differs: item says 500mg, catalog says 250 mg.',
      'Dosage form differs: item says tablet, catalog says capsule.',
    ])

    expect(
      matchWarnings('Paracetamol 500 mg tablet', {
        strength: '500 mg',
        dosage_form: 'tablet',
      }),
    ).toEqual([])
  })

  it('does not allow publishing unmatched items', () => {
    expect(isPublishable(item())).toBe(true)
    expect(isPublishable(item({ match_status: 'unmatched', medicine: null }))).toBe(false)
  })
})
