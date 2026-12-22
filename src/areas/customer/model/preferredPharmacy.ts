export type PreferredPharmacy = {
  id: string
  name: string
  address: string
  phone: string | null
  savedAt: string
}

const STORAGE_KEY = 'pharmaspot:preferred-pharmacy'
export const PREFERRED_PHARMACY_EVENT = 'pharmaspot:preferred-pharmacy'

function isPreferredPharmacy(value: unknown): value is PreferredPharmacy {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const candidate = value as Record<string, unknown>

  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.address === 'string' &&
    typeof candidate.savedAt === 'string' &&
    (candidate.phone === null || typeof candidate.phone === 'string')
  )
}

/**
 * Preferred pharmacy details only (id, name, address, phone, savedAt). No
 * inventory or availability data is ever stored with it.
 */
export function loadPreferredPharmacy(): PreferredPharmacy | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    const parsed: unknown = JSON.parse(raw)

    return isPreferredPharmacy(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function savePreferredPharmacy(pharmacy: PreferredPharmacy): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pharmacy))
  } catch {
    // Ignore storage quota/privacy failures.
  }

  window.dispatchEvent(new Event(PREFERRED_PHARMACY_EVENT))
}

export function clearPreferredPharmacy(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }

  window.dispatchEvent(new Event(PREFERRED_PHARMACY_EVENT))
}
