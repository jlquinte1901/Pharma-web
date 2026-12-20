import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  CustomerLocationContext,
  type CustomerLocationValue,
  type GeoPoint,
} from '@/areas/customer/model/location'

export function CustomerLocationProvider({ children }: { children: ReactNode }) {
  const [point, setPointState] = useState<GeoPoint | null>(null)

  const setPoint = useCallback((next: GeoPoint) => {
    setPointState(next)
  }, [])

  const clearPoint = useCallback(() => {
    setPointState(null)
  }, [])

  const value = useMemo<CustomerLocationValue>(
    () => ({ point, setPoint, clearPoint }),
    [point, setPoint, clearPoint],
  )

  return (
    <CustomerLocationContext.Provider value={value}>{children}</CustomerLocationContext.Provider>
  )
}
