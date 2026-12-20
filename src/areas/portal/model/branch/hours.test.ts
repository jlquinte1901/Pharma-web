import { describe, expect, it } from 'vitest'
import {
  defaultWeekHours,
  validateWeekHours,
  weekHoursFromApi,
  weekHoursToPayload,
} from '@/areas/portal/model/branch/hours'

describe('branch hours', () => {
  it('validates open days, split shifts, and closing time order', () => {
    const hours = defaultWeekHours()
    hours[1].shifts.push({ opens_at: '19:00', closes_at: '21:00' })
    expect(validateWeekHours(hours)).toEqual({})

    hours[2].shifts[0] = { opens_at: '18:00', closes_at: '08:00' }
    expect(validateWeekHours(hours)['2.0.closes_at']).toMatch(/after opening/i)

    hours[3].shifts = []
    expect(validateWeekHours(hours)['3.empty']).toMatch(/at least one shift/i)
  })

  it('converts between API rows and editor state', () => {
    const apiHours = weekHoursToPayload(defaultWeekHours())
    const state = weekHoursFromApi(apiHours)

    expect(state[1]).toEqual({
      isClosed: false,
      shifts: [{ opens_at: '08:00', closes_at: '18:00' }],
    })
    expect(state[7]).toEqual({ isClosed: true, shifts: [] })
  })
})
