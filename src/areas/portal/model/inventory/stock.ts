import { format, isValid, parseISO } from 'date-fns'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'

export type AdjustmentType = 'receipt' | 'sale_adjustment' | 'damage' | 'correction'

export type MovementType = AdjustmentType | 'confirmation'

export type StockMovement = {
  id: string
  type: MovementType
  quantity_delta: number
  quantity_after: number
  reason: string | null
  created_at: string | null
}

export type StockAdjustmentResult = {
  movement: StockMovement
  item: InventoryItem
}

export type StockAdjustmentPayload = {
  type: AdjustmentType
  quantity_delta?: number
  set_quantity?: number
  reason?: string | null
}

export type AdjustmentMethod = 'delta' | 'set'

export type AdjustmentDraft = {
  type: AdjustmentType
  method: AdjustmentMethod
  amount: string
  reason: string
}

export type AdjustmentPreview = {
  before: number
  after: number | null
  delta: number | null
  error: string | null
  isNoChange: boolean
  willBeLowStock: boolean
  willBeOutOfStock: boolean
  payload: StockAdjustmentPayload | null
}

export const ADJUSTMENT_TYPES: Array<{
  value: AdjustmentType
  label: string
  description: string
}> = [
  {
    value: 'receipt',
    label: 'Stock received',
    description: 'Delivery or new stock added to the shelf.',
  },
  {
    value: 'sale_adjustment',
    label: 'Sale / usage',
    description: 'Stock sold, dispensed, or used.',
  },
  {
    value: 'damage',
    label: 'Damage / expiry',
    description: 'Stock damaged, expired, or otherwise removed.',
  },
  {
    value: 'correction',
    label: 'Correction',
    description: 'Fix a counting error after a physical count.',
  },
]

export const MOVEMENT_TYPES: MovementType[] = [
  'receipt',
  'sale_adjustment',
  'damage',
  'correction',
  'confirmation',
]

const MOVEMENT_LABELS: Record<MovementType, string> = {
  receipt: 'Stock received',
  sale_adjustment: 'Sale / usage',
  damage: 'Damage / expiry',
  correction: 'Correction',
  confirmation: 'Stock confirmed',
}

export function movementTypeLabel(type: MovementType | string): string {
  return MOVEMENT_LABELS[type as MovementType] ?? type
}

export function adjustmentInputLabel(type: AdjustmentType, method: AdjustmentMethod): string {
  if (method === 'set') {
    return 'New quantity on hand'
  }

  switch (type) {
    case 'receipt':
      return 'Quantity received'
    case 'sale_adjustment':
      return 'Quantity sold or used'
    case 'damage':
      return 'Quantity damaged or expired'
    case 'correction':
      return 'Quantity change (+ or −)'
  }
}

export function adjustmentInputHint(type: AdjustmentType, method: AdjustmentMethod): string {
  if (method === 'set') {
    return 'Sets the exact quantity after a physical count.'
  }

  switch (type) {
    case 'receipt':
      return 'Adds this quantity to current stock.'
    case 'sale_adjustment':
    case 'damage':
      return 'Removes this quantity from current stock.'
    case 'correction':
      return 'Positive adds stock; negative removes stock.'
  }
}

function parseWholeNumber(raw: string): number | null {
  const trimmed = raw.trim()

  if (!/^-?\d+$/.test(trimmed)) {
    return null
  }

  const value = Number(trimmed)

  return Number.isSafeInteger(value) ? value : null
}

export function isLowStock(item: InventoryItem): boolean {
  if (item.availability_mode === 'status_only') {
    return item.availability === 'low'
  }

  return (
    item.quantity > 0 &&
    item.low_stock_threshold !== null &&
    item.quantity <= item.low_stock_threshold
  )
}

export function isOutOfStock(item: InventoryItem): boolean {
  if (item.availability_mode === 'status_only') {
    return item.availability === 'out_of_stock'
  }

  return item.quantity === 0
}

export function formatStockSummary(item: InventoryItem): string {
  if (item.availability_mode === 'status_only') {
    return `${(item.availability ?? 'not listed').replace(/_/g, ' ')} · status only`
  }

  return `${item.quantity} ${item.unit}`
}

export function formatStockChange(delta: number, unit?: string): string {
  const suffix = unit ? ` ${unit}` : ''

  if (delta === 0) {
    return 'No change'
  }

  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)}${suffix}`
}

export function formatMovementDate(value: string | null): string {
  if (!value) {
    return '—'
  }

  try {
    const date = parseISO(value)

    return isValid(date) ? format(date, 'MMM d, yyyy · h:mm a') : '—'
  } catch {
    return '—'
  }
}

/**
 * Computes the resulting stock and payload before the user submits. Invalid
 * drafts (negative result, non-integers, no change) return a null payload so
 * the UI can block submission and explain why.
 */
export function computeAdjustmentPreview(
  item: InventoryItem,
  draft: AdjustmentDraft,
): AdjustmentPreview {
  const before = item.quantity
  const base: AdjustmentPreview = {
    before,
    after: null,
    delta: null,
    error: null,
    isNoChange: false,
    willBeLowStock: false,
    willBeOutOfStock: false,
    payload: null,
  }
  const raw = draft.amount.trim()

  if (raw === '') {
    return base
  }

  const parsed = parseWholeNumber(raw)

  if (parsed === null) {
    return {
      ...base,
      error:
        draft.method === 'set'
          ? 'Enter a whole number for the new quantity.'
          : draft.type === 'correction'
            ? 'Enter a signed whole number, e.g. -3 or 5.'
            : 'Enter a positive whole number.',
    }
  }

  let nextQuantity: number
  let delta: number
  let payload: StockAdjustmentPayload

  if (draft.method === 'set') {
    if (parsed < 0) {
      return { ...base, error: 'Quantity cannot be negative.' }
    }

    nextQuantity = parsed
    delta = nextQuantity - before
    payload = {
      type: draft.type,
      set_quantity: nextQuantity,
      reason: draft.reason.trim() || null,
    }
  } else {
    if (draft.type === 'correction') {
      if (parsed === 0) {
        return { ...base, error: 'Enter a non-zero quantity change.' }
      }

      delta = parsed
    } else {
      if (parsed <= 0) {
        return { ...base, error: 'Enter a positive whole number.' }
      }

      delta = draft.type === 'receipt' ? parsed : -parsed
    }

    nextQuantity = before + delta
    payload = {
      type: draft.type,
      quantity_delta: delta,
      reason: draft.reason.trim() || null,
    }
  }

  if (nextQuantity < 0) {
    return {
      ...base,
      delta,
      error: `Cannot reduce below 0 — only ${before} ${item.unit} on hand.`,
    }
  }

  if (nextQuantity > 10_000_000) {
    return {
      ...base,
      delta,
      error: 'Resulting quantity cannot exceed 10,000,000.',
    }
  }

  const isNoChange = nextQuantity === before
  const tracksQuantity = item.availability_mode === 'quantity'

  return {
    before,
    after: nextQuantity,
    delta,
    error: null,
    isNoChange,
    willBeLowStock:
      tracksQuantity &&
      nextQuantity > 0 &&
      item.low_stock_threshold !== null &&
      nextQuantity <= item.low_stock_threshold,
    willBeOutOfStock: tracksQuantity && nextQuantity === 0,
    payload: isNoChange ? null : payload,
  }
}
