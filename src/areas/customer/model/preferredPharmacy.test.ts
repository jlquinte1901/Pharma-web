import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearPreferredPharmacy,
  loadPreferredPharmacy,
  savePreferredPharmacy,
} from '@/areas/customer/model/preferredPharmacy'

describe('preferred pharmacy storage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('stores only contact details and savedAt, never inventory', () => {
    const savedAt = '2026-12-22T01:00:00.000Z'
    savePreferredPharmacy({
      id: 'branch-1',
      name: 'Demo Pharmacy - Downtown',
      address: 'Montilla Boulevard, Butuan City',
      phone: '+639170000000',
      savedAt,
    })

    expect(loadPreferredPharmacy()).toEqual({
      id: 'branch-1',
      name: 'Demo Pharmacy - Downtown',
      address: 'Montilla Boulevard, Butuan City',
      phone: '+639170000000',
      savedAt,
    })

    const raw = window.localStorage.getItem('pharmaspot:preferred-pharmacy') ?? ''
    expect(Object.keys(JSON.parse(raw) as Record<string, unknown>).sort()).toEqual([
      'address',
      'id',
      'name',
      'phone',
      'savedAt',
    ])
    expect(raw).not.toMatch(/quantity|availability|stock/i)

    clearPreferredPharmacy()
    expect(loadPreferredPharmacy()).toBeNull()
  })

  it('ignores malformed or incomplete stored data', () => {
    window.localStorage.setItem('pharmaspot:preferred-pharmacy', 'not-json')
    expect(loadPreferredPharmacy()).toBeNull()

    window.localStorage.setItem(
      'pharmaspot:preferred-pharmacy',
      JSON.stringify({ id: 'branch-1', name: 'Missing fields' }),
    )
    expect(loadPreferredPharmacy()).toBeNull()
  })
})
