import { createContext, useContext } from 'react'

export type GeoOrigin = 'gps' | 'area' | 'map' | 'manual'

/** Demo-area default so the map is useful before a location is chosen. */
export const DEFAULT_MAP_CENTER = { lat: 8.9475, lng: 125.5406 } as const

export type GeoPoint = {
  lat: number
  lng: number
  origin: GeoOrigin
  label: string | null
}

export type CustomerLocationValue = {
  point: GeoPoint | null
  setPoint: (point: GeoPoint) => void
  clearPoint: () => void
}

export const CustomerLocationContext = createContext<CustomerLocationValue | null>(null)

/**
 * Holds the customer's search point for the current tab only. It is never
 * persisted and callers must never write it into the URL.
 */
export function useCustomerLocation(): CustomerLocationValue {
  const context = useContext(CustomerLocationContext)

  if (!context) {
    throw new Error('useCustomerLocation must be used inside CustomerLocationProvider.')
  }

  return context
}

/** For pages that can work with or without a remembered search point. */
export function useOptionalCustomerLocation(): CustomerLocationValue | null {
  return useContext(CustomerLocationContext)
}

export function activeLocationLabel(point: GeoPoint | null, area: string): string | null {
  if (point) {
    if (point.origin === 'gps') {
      return 'Your location'
    }

    if (point.origin === 'map') {
      return 'Map area'
    }

    if (point.origin === 'manual') {
      return 'Entered coordinates'
    }

    return point.label ?? (area || 'Selected area')
  }

  return area ? `Area: ${area}` : null
}

export function nearLocationLabel(point: GeoPoint | null, area: string): string {
  if (point) {
    if (point.origin === 'gps') {
      return 'your location'
    }

    if (point.origin === 'map') {
      return 'the map area'
    }

    if (point.origin === 'manual') {
      return 'your entered coordinates'
    }

    return point.label ?? (area || 'the selected area')
  }

  return area || 'the selected area'
}

export type DeviceLocationErrorCode = 'unsupported' | 'denied' | 'timeout' | 'unavailable'

export class DeviceLocationError extends Error {
  readonly code: DeviceLocationErrorCode

  constructor(code: DeviceLocationErrorCode) {
    super(`Device location failed: ${code}`)
    this.name = 'DeviceLocationError'
    this.code = code
  }
}

export function deviceLocationErrorMessage(code: DeviceLocationErrorCode): string {
  switch (code) {
    case 'unsupported':
      return 'This browser cannot share your location. Pan the map and tap “Search this area” instead.'
    case 'denied':
      return 'Location permission was denied by the browser. Click the icon left of the address bar, set Location to Allow, then try again.'
    case 'timeout':
      return 'Location took too long. On Windows, open Settings → Privacy & security → Location and turn on “Location services” and “Let desktop apps access your location”, then try again.'
    case 'unavailable':
      return 'Your browser could not determine a location right now. You can pan the map and tap “Search this area” instead.'
  }
}

function getCurrentPositionOnce(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    let settled = false

    const finish = (callback: () => void) => {
      if (settled) {
        return
      }

      settled = true
      window.clearTimeout(safetyTimer)
      callback()
    }

    const safetyTimer = window.setTimeout(
      () => {
        finish(() => reject(new DeviceLocationError('timeout')))
      },
      (options.timeout ?? 15_000) + 1_500,
    )

    navigator.geolocation.getCurrentPosition(
      (position) => {
        finish(() => resolve(position))
      },
      (error) => {
        const code: DeviceLocationErrorCode =
          error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable'

        finish(() => reject(new DeviceLocationError(code)))
      },
      options,
    )
  })
}

async function browserPermissionIsDenied(): Promise<boolean> {
  try {
    if (!navigator.permissions?.query) {
      return false
    }

    const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName })

    return status.state === 'denied'
  } catch {
    return false
  }
}

function coordsFromPosition(position: GeolocationPosition): { lat: number; lng: number } {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
  }
}

/**
 * Requests the device location only when called from an explicit user action.
 *
 * Strategy:
 * 1. If the browser already has a recent cached fix, return it immediately.
 * 2. Otherwise ask for a fresh fix with a shorter timeout than before.
 * 3. If the user explicitly denied permission, fail immediately instead of
 *    making them wait for a timeout.
 */
export async function requestDeviceLocation(): Promise<{ lat: number; lng: number }> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new DeviceLocationError('unsupported')
  }

  if (await browserPermissionIsDenied()) {
    throw new DeviceLocationError('denied')
  }

  // Phase 1: accept a recently cached position (returns instantly when present).
  try {
    const cached = await getCurrentPositionOnce({
      enableHighAccuracy: false,
      timeout: 3_500,
      maximumAge: 10 * 60_000,
    })

    return coordsFromPosition(cached)
  } catch (caught) {
    const error =
      caught instanceof DeviceLocationError ? caught : new DeviceLocationError('unavailable')

    if (error.code === 'denied' || error.code === 'unsupported') {
      throw error
    }
  }

  // Phase 2: ask the device for a fresh fix.
  try {
    const fresh = await getCurrentPositionOnce({
      enableHighAccuracy: false,
      timeout: 15_000,
      maximumAge: 60_000,
    })

    return coordsFromPosition(fresh)
  } catch (caught) {
    throw caught instanceof DeviceLocationError ? caught : new DeviceLocationError('unavailable')
  }
}
