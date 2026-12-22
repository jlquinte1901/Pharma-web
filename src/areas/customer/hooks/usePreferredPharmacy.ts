import { useCallback, useEffect, useState } from 'react'
import {
  PREFERRED_PHARMACY_EVENT,
  clearPreferredPharmacy,
  loadPreferredPharmacy,
  savePreferredPharmacy,
  type PreferredPharmacy,
} from '@/areas/customer/model/preferredPharmacy'

export function usePreferredPharmacy() {
  const [preferred, setPreferred] = useState<PreferredPharmacy | null>(() =>
    typeof window === 'undefined' ? null : loadPreferredPharmacy(),
  )

  useEffect(() => {
    const sync = () => setPreferred(loadPreferredPharmacy())
    window.addEventListener(PREFERRED_PHARMACY_EVENT, sync)
    window.addEventListener('storage', sync)

    return () => {
      window.removeEventListener(PREFERRED_PHARMACY_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const save = useCallback((pharmacy: PreferredPharmacy) => {
    savePreferredPharmacy(pharmacy)
  }, [])

  const clear = useCallback(() => {
    clearPreferredPharmacy()
  }, [])

  return { preferred, save, clear }
}
