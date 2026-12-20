import type { BranchHour } from '@/areas/portal/model/branch/types'

export type Shift = {
  opens_at: string
  closes_at: string
}

export type DayHours = {
  isClosed: boolean
  shifts: Shift[]
}

export type WeekHours = Record<number, DayHours>

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
}

export function defaultWeekHours(): WeekHours {
  return {
    1: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '18:00' }] },
    2: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '18:00' }] },
    3: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '18:00' }] },
    4: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '18:00' }] },
    5: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '18:00' }] },
    6: { isClosed: false, shifts: [{ opens_at: '08:00', closes_at: '12:00' }] },
    7: { isClosed: true, shifts: [] },
  }
}

export function weekHoursFromApi(hours: BranchHour[]): WeekHours {
  const result: WeekHours = {}

  for (let day = 1; day <= 7; day++) {
    const entries = hours.filter((hour) => hour.day_of_week === day)
    const closed = entries.length === 0 || entries.every((hour) => hour.is_closed)
    const shifts = entries
      .filter((hour) => !hour.is_closed && hour.opens_at && hour.closes_at)
      .map((hour) => ({
        opens_at: (hour.opens_at ?? '').slice(0, 5),
        closes_at: (hour.closes_at ?? '').slice(0, 5),
      }))

    result[day] = { isClosed: closed, shifts }
  }

  return result
}

export function weekHoursToPayload(hours: WeekHours): BranchHour[] {
  const payload: BranchHour[] = []

  for (let day = 1; day <= 7; day++) {
    const dayHours = hours[day]

    if (!dayHours || dayHours.isClosed) {
      payload.push({
        day_of_week: day,
        opens_at: null,
        closes_at: null,
        is_closed: true,
      })

      continue
    }

    for (const shift of dayHours.shifts) {
      payload.push({
        day_of_week: day,
        opens_at: shift.opens_at,
        closes_at: shift.closes_at,
        is_closed: false,
      })
    }
  }

  return payload
}

/**
 * Returns errors keyed like `1.0.closes_at` so the editor can render them per shift.
 */
export function validateWeekHours(hours: WeekHours): Record<string, string> {
  const errors: Record<string, string> = {}

  for (let day = 1; day <= 7; day++) {
    const dayHours = hours[day]

    if (!dayHours || dayHours.isClosed) {
      continue
    }

    if (dayHours.shifts.length === 0) {
      errors[`${day}.empty`] = 'Add at least one shift or mark this day closed.'
      continue
    }

    dayHours.shifts.forEach((shift, index) => {
      if (!shift.opens_at || !shift.closes_at) {
        errors[`${day}.${index}.time`] = 'Opening and closing times are required.'
        return
      }

      if (shift.closes_at <= shift.opens_at) {
        errors[`${day}.${index}.closes_at`] = 'Closing time must be after opening time.'
      }
    })
  }

  return errors
}
