export type IdempotencyKeyStore = {
  current: { signature: string; key: string } | null
}

function fallbackUuid(): string {
  const bytes = new Uint8Array(16)

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let index = 0; index < bytes.length; index++) {
      bytes[index] = Math.floor(Math.random() * 256)
    }
  }

  // RFC 4122 version 4 UUID bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return fallbackUuid()
}

/**
 * Keeps one Idempotency-Key per identical payload (one user intent). Retrying
 * the same payload reuses the key so the server can replay safely; editing the
 * payload creates a new key so the server does not reject it as reused.
 */
export function getOrCreateIdempotencyKey(store: IdempotencyKeyStore, payload: unknown): string {
  const signature = JSON.stringify(payload)

  if (store.current?.signature === signature) {
    return store.current.key
  }

  const key = createIdempotencyKey()
  store.current = { signature, key }

  return key
}

export function resetIdempotencyKey(store: IdempotencyKeyStore): void {
  store.current = null
}
