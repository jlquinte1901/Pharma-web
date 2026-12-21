import { createContext, useContext } from 'react'

export type GeoOrigin = 'gps' | 'area' | 'map' | 'manual'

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
      return 'This browser cannot share your location. Search by area or enter coordinates instead.'
    case 'denied':
      return 'Location permission was denied by the browser. Click the icon left of the address bar, set Location to Allow, then try again — or enter coordinates below.'
    case 'timeout':
      return 'Your browser took too long to get a location. Make sure the browser site permission is Allow and Windows location is on, then try again — or enter coordinates below.'
    case 'unavailable':
      return 'Your browser could not determine a location (this needs Wi-Fi positioning or GPS). Enter coordinates below to search near an area.'
  }
}

/**
 * Requests the device location only when called from an explicit user action.
 */
export function requestDeviceLocation(): Promise<{ lat: number; lng: number }> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.reject(new DeviceLocationError('unsupported'))
  }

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

    const safetyTimer = window.setTimeout(() => {
      finish(() => reject(new DeviceLocationError('timeout')))
    }, 22_000)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        finish(() =>
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          }),
        )
      },
      (error) => {
        const code: DeviceLocationErrorCode =
          error.code === error.PERMISSION_DENIED
            ? 'denied'
            : error.code === error.TIMEOUT
              ? 'timeout'
              : 'unavailable'

        finish(() => reject(new DeviceLocationError(code)))
      },
      { enableHighAccuracy: false, timeout: 20_000, maximumAge: 60_000 },
    )
  })
}
