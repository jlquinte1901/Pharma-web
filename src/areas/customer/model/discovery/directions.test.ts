import { describe, expect, it } from 'vitest'
import {
  formatRouteDistance,
  formatRouteDuration,
  parseOsrmRoute,
} from '@/areas/customer/model/discovery/directions'

const OSRM_RESPONSE = {
  code: 'Ok',
  routes: [
    {
      distance: 1492.4,
      duration: 3725,
      geometry: {
        type: 'LineString',
        coordinates: [
          [125.5406, 8.9475],
          [125.5429, 8.9477],
        ],
      },
      legs: [
        {
          steps: [
            {
              distance: 98.5,
              duration: 20,
              name: 'South Montilla Boulevard',
              maneuver: { type: 'depart', modifier: 'straight' },
            },
            {
              distance: 700,
              duration: 1800,
              name: 'Jose C. Aquino Avenue',
              maneuver: { type: 'turn', modifier: 'right' },
            },
            {
              distance: 693.9,
              duration: 1905,
              name: 'Jose C. Aquino Avenue',
              maneuver: { type: 'roundabout', exit: 2 },
            },
            {
              distance: 0,
              duration: 0,
              name: 'Ester Luna Street',
              maneuver: { type: 'arrive', modifier: 'right' },
            },
          ],
        },
      ],
    },
  ],
}

describe('in-app directions helpers', () => {
  it('parses OSRM geometry, steps, and road names into a PharmaSpot route', () => {
    const route = parseOsrmRoute(OSRM_RESPONSE, 'Demo Pharmacy - Downtown')

    expect(route.distanceMeters).toBe(1492.4)
    expect(route.durationSeconds).toBe(3725)
    expect(route.geometry).toEqual([
      [125.5406, 8.9475],
      [125.5429, 8.9477],
    ])
    expect(route.via).toEqual([
      'South Montilla Boulevard',
      'Jose C. Aquino Avenue',
      'Ester Luna Street',
    ])
    expect(route.steps.map((step) => step.instruction)).toEqual([
      'Head out on South Montilla Boulevard',
      'Turn right onto Jose C. Aquino Avenue',
      'At the roundabout, take exit 2 onto Jose C. Aquino Avenue',
      'Arrive at Demo Pharmacy - Downtown',
    ])
  })

  it('rejects a response without a usable route', () => {
    expect(() => parseOsrmRoute({ code: 'NoRoute', routes: [] }, 'Demo')).toThrow(
      'No route could be found',
    )
    expect(() =>
      parseOsrmRoute({ code: 'Ok', routes: [{ geometry: { coordinates: [] } }] }, 'Demo'),
    ).toThrow('No route could be found')
  })

  it('formats route distances and durations for the panel', () => {
    expect(formatRouteDistance(492.4)).toBe('490 m')
    expect(formatRouteDistance(1492.4)).toBe('1.5 km')
    expect(formatRouteDuration(45)).toBe('1 min')
    expect(formatRouteDuration(3725)).toBe('1 h 2 min')
    expect(formatRouteDuration(3600)).toBe('1 h')
  })
})
