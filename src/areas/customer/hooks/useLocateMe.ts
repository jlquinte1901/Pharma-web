import { useCallback, useState } from 'react'
import {
  DeviceLocationError,
  deviceLocationErrorMessage,
  requestDeviceLocation,
} from '@/areas/customer/model/location'

/**
 * Explicit-tap device location. Coordinates are returned to the caller only
 * and are never persisted or written to the URL.
 */
export function useLocateMe() {
  const [locating, setLocating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const locateMe = useCallback(async () => {
    setError(null)
    setLocating(true)

    try {
      return await requestDeviceLocation()
    } catch (caught) {
      setError(
        caught instanceof DeviceLocationError
          ? deviceLocationErrorMessage(caught.code)
          : deviceLocationErrorMessage('unavailable'),
      )
      return null
    } finally {
      setLocating(false)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])

  return { locateMe, locating, error, clearError }
}
