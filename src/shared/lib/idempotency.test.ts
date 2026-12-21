import { describe, expect, it } from 'vitest'
import {
  createIdempotencyKey,
  getOrCreateIdempotencyKey,
  resetIdempotencyKey,
  type IdempotencyKeyStore,
} from '@/shared/lib/idempotency'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

describe('idempotency keys', () => {
  it('creates UUID v4 keys', () => {
    const first = createIdempotencyKey()
    const second = createIdempotencyKey()

    expect(first).toMatch(UUID_PATTERN)
    expect(second).toMatch(UUID_PATTERN)
    expect(first).not.toBe(second)
  })

  it('reuses a key for the same payload and rotates it when the payload changes', () => {
    const store: IdempotencyKeyStore = { current: null }

    const first = getOrCreateIdempotencyKey(store, { quantity_delta: 5, type: 'receipt' })
    const retry = getOrCreateIdempotencyKey(store, { quantity_delta: 5, type: 'receipt' })
    const changed = getOrCreateIdempotencyKey(store, { quantity_delta: 6, type: 'receipt' })

    expect(retry).toBe(first)
    expect(changed).not.toBe(first)
    expect(changed).toMatch(UUID_PATTERN)

    resetIdempotencyKey(store)
    expect(store.current).toBeNull()
  })
})
