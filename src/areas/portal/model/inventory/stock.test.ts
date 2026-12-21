import { describe, expect, it } from 'vitest'
import {
  formatStockChange,
  formatStockSummary,
  computeAdjustmentPreview,
  isLowStock,
  isOutOfStock,
  type AdjustmentDraft,
} from '@/areas/portal/model/inventory/stock'
import { buildInventoryItem, buildPortalBranch } from '@/test/fixtures/portal'
import {
  confirmedOverdueDays,
  lastConfirmedDescription,
  sortByStaleness,
  stalenessSortValue,
} from '@/areas/portal/model/dashboard/staleness'

function preview(
  itemOverrides: Parameters<typeof buildInventoryItem>[0],
  draft: Partial<AdjustmentDraft>,
) {
  return computeAdjustmentPreview(buildInventoryItem(itemOverrides), {
    type: 'receipt',
    method: 'delta',
    amount: '',
    reason: '',
    ...draft,
  })
}

describe('stock adjustment preview', () => {
  it('computes delta adjustments for received, sold, and damaged stock', () => {
    const received = preview({ quantity: 10 }, { type: 'receipt', amount: '5' })
    expect(received.after).toBe(15)
    expect(received.delta).toBe(5)
    expect(received.payload).toEqual({ type: 'receipt', quantity_delta: 5, reason: null })

    const sold = preview({ quantity: 10 }, { type: 'sale_adjustment', amount: '3' })
    expect(sold.after).toBe(7)
    expect(sold.payload).toEqual({ type: 'sale_adjustment', quantity_delta: -3, reason: null })

    const damaged = preview({ quantity: 10 }, { type: 'damage', amount: '2', reason: '  Expired ' })
    expect(damaged.after).toBe(8)
    expect(damaged.payload).toEqual({ type: 'damage', quantity_delta: -2, reason: 'Expired' })
  })

  it('supports signed corrections and set-quantity adjustments', () => {
    const correction = preview({ quantity: 10 }, { type: 'correction', amount: '-4' })
    expect(correction.after).toBe(6)
    expect(correction.payload).toEqual({ type: 'correction', quantity_delta: -4, reason: null })

    const setQuantity = preview(
      { quantity: 10 },
      { type: 'correction', method: 'set', amount: '7' },
    )
    expect(setQuantity.after).toBe(7)
    expect(setQuantity.delta).toBe(-3)
    expect(setQuantity.payload).toEqual({ type: 'correction', set_quantity: 7, reason: null })
  })

  it('blocks negative results and invalid drafts before any request is made', () => {
    const negative = preview({ quantity: 10 }, { type: 'sale_adjustment', amount: '11' })
    expect(negative.after).toBeNull()
    expect(negative.payload).toBeNull()
    expect(negative.error).toMatch(/Cannot reduce below 0 — only 10 tablet on hand/i)

    expect(preview({ quantity: 10 }, { method: 'set', amount: '-1' }).error).toBe(
      'Quantity cannot be negative.',
    )
    expect(preview({ quantity: 10 }, { amount: '1.5' }).error).toMatch(/whole number/i)
    expect(preview({ quantity: 10 }, { type: 'receipt', amount: '0' }).error).toMatch(/positive/i)
    expect(preview({ quantity: 10 }, { type: 'correction', amount: '0' }).error).toMatch(
      /non-zero/i,
    )
    expect(preview({ quantity: 10 }, { amount: '' }).payload).toBeNull()
  })

  it('flags no-change drafts and low or out-of-stock results in the preview', () => {
    const unchanged = preview({ quantity: 10 }, { method: 'set', amount: '10' })
    expect(unchanged.isNoChange).toBe(true)
    expect(unchanged.payload).toBeNull()

    const low = preview(
      { quantity: 6, low_stock_threshold: 5 },
      { type: 'sale_adjustment', amount: '2' },
    )
    expect(low.willBeLowStock).toBe(true)
    expect(low.willBeOutOfStock).toBe(false)

    const out = preview({ quantity: 2 }, { type: 'sale_adjustment', amount: '2' })
    expect(out.after).toBe(0)
    expect(out.willBeOutOfStock).toBe(true)
    expect(out.willBeLowStock).toBe(false)
  })

  it('formats stock summaries and low-stock indicators', () => {
    expect(isLowStock(buildInventoryItem({ quantity: 4, low_stock_threshold: 5 }))).toBe(true)
    expect(isLowStock(buildInventoryItem({ quantity: 0, low_stock_threshold: 5 }))).toBe(false)
    expect(isLowStock(buildInventoryItem({ quantity: 6, low_stock_threshold: 5 }))).toBe(false)
    expect(
      isLowStock(
        buildInventoryItem({
          availability_mode: 'status_only',
          availability: 'low',
          quantity: 40,
        }),
      ),
    ).toBe(true)
    expect(isOutOfStock(buildInventoryItem({ quantity: 0 }))).toBe(true)
    expect(formatStockSummary(buildInventoryItem({ quantity: 12, unit: 'capsule' }))).toBe(
      '12 capsule',
    )
    expect(
      formatStockSummary(
        buildInventoryItem({
          availability_mode: 'status_only',
          availability: 'out_of_stock',
        }),
      ),
    ).toBe('out of stock · status only')
    expect(formatStockChange(0, 'tablet')).toBe('No change')
    expect(formatStockChange(5, 'tablet')).toBe('+5 tablet')
    expect(formatStockChange(-2, 'tablet')).toBe('−2 tablet')
  })
})

describe('needs-update staleness ordering', () => {
  it('sorts never-confirmed items first, then oldest confirmations', () => {
    const rows = [
      {
        item: buildInventoryItem({
          id: 'newest',
          local_name: 'Newest',
          last_stock_confirmed_at: '2026-12-19T08:00:00Z',
        }),
      },
      {
        item: buildInventoryItem({
          id: 'never',
          local_name: 'Never',
          last_stock_confirmed_at: null,
        }),
      },
      {
        item: buildInventoryItem({
          id: 'oldest',
          local_name: 'Oldest',
          last_stock_confirmed_at: '2026-12-10T08:00:00Z',
        }),
      },
    ]

    expect(sortByStaleness(rows).map((row) => row.item.id)).toEqual(['never', 'oldest', 'newest'])
    expect(stalenessSortValue(null)).toBeLessThan(stalenessSortValue('2026-12-10T08:00:00Z'))
  })

  it('describes last confirmation recency and overdue days', () => {
    expect(lastConfirmedDescription(null)).toBe('Never confirmed')
    expect(lastConfirmedDescription('not-a-date')).toBe('Never confirmed')
    expect(lastConfirmedDescription('2026-12-20T08:00:00Z')).toMatch(/^Last confirmed/)

    const now = Date.parse('2026-12-21T08:00:00Z')
    expect(confirmedOverdueDays(null, now)).toBeNull()
    expect(confirmedOverdueDays('2026-12-19T08:00:00Z', now)).toBe(2)
  })

  it('keeps branch fixtures independent for dashboard tests', () => {
    expect(buildPortalBranch({ id: 'branch-2' }).id).toBe('branch-2')
  })
})
