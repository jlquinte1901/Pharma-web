import { describe, expect, it } from 'vitest'
import {
  asAvailability,
  availabilityExplanation,
  directionsUrl,
  formatDistance,
  formatPrice,
  groupByRankTier,
  groupPublicHours,
  markerAriaLabel,
  markerState,
  phoneHref,
} from '@/areas/customer/model/discovery/format'
import { buildBranch, buildMedicine, buildSearchResult } from '@/test/fixtures/customer'

describe('customer discovery formatting', () => {
  it('groups by the server rank tier without reordering items inside a tier', () => {
    const freshA = buildSearchResult({
      branch: buildBranch({ id: 'branch-a', name: 'Alpha' }),
      rank_tier: 1,
      distance_km: 0.5,
    })
    const freshB = buildSearchResult({
      branch: buildBranch({ id: 'branch-b', name: 'Beta' }),
      rank_tier: 1,
      distance_km: 1.5,
    })
    const out = buildSearchResult({
      branch: buildBranch({ id: 'branch-out', name: 'Out' }),
      rank_tier: 4,
      availability: 'out_of_stock',
      freshness: 'fresh',
    })
    const notListed = buildSearchResult({
      branch: buildBranch({ id: 'branch-none', name: 'None' }),
      rank_tier: 5,
      availability: 'not_listed',
      freshness: null,
      listing: null,
      price: null,
    })

    const groups = groupByRankTier([freshA, freshB, out, notListed])

    expect(groups.map((group) => group.tier)).toEqual([1, 4, 5])
    expect(groups[0].items.map((item) => item.branch.id)).toEqual(['branch-a', 'branch-b'])
    expect(groups[0].meta.label).toBe('Available · recently confirmed')
    expect(groups[1].meta.label).toBe('Reported out of stock')
    expect(groups[2].meta.label).toBe('Not listed')
  })

  it('keeps out of stock, not listed, and unknown freshness distinct', () => {
    expect(markerState({ availability: 'out_of_stock', freshness: 'fresh' })).toBe('out_of_stock')
    expect(markerState({ availability: 'not_listed', freshness: null })).toBe('not_listed')
    expect(markerState({ availability: 'in_stock', freshness: 'unknown' })).toBe('unknown')
    expect(markerState({ availability: 'low', freshness: 'overdue' })).toBe('low')
    expect(markerState({ availability: 'in_stock', freshness: 'fresh' })).toBe('in_stock')
    expect(markerAriaLabel('out_of_stock')).toBe('Reported out of stock')
    expect(markerAriaLabel('not_listed')).toBe('Not listed')

    expect(availabilityExplanation('out_of_stock')).not.toBe(availabilityExplanation('not_listed'))
    expect(availabilityExplanation('not_listed')).toMatch(/has not listed/i)
    expect(availabilityExplanation('out_of_stock')).toMatch(
      /reported this medicine as out of stock/i,
    )
  })

  it('formats distance, price, directions, and phone links', () => {
    expect(formatDistance(0.24)).toBe('240 m away')
    expect(formatDistance(1.24)).toBe('1.2 km away')

    expect(formatPrice({ amount: '12.50', currency: 'PHP' })).toContain('12.50')
    expect(formatPrice(null)).toBeNull()
    expect(formatPrice({ amount: null, currency: 'PHP' })).toBeNull()

    const branch = buildBranch()
    expect(directionsUrl(branch)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=8.4851%2C124.6472',
    )
    expect(
      directionsUrl(
        buildBranch({ location: null, address: { ...branch.address, line_1: 'Demo Street' } }),
      ),
    ).toContain('Demo%20Street')
    expect(phoneHref('+63 917 000 0000')).toBe('tel:+639170000000')
    expect(phoneHref(null)).toBeNull()
  })

  it('builds a full Monday-to-Sunday schedule from API hour rows', () => {
    const schedule = groupPublicHours(buildBranch().hours)

    expect(schedule).toHaveLength(7)
    expect(schedule[0]).toMatchObject({ label: 'Monday', shifts: ['08:00–18:00'] })
    expect(schedule[5]).toMatchObject({ label: 'Saturday', shifts: ['08:00–12:00'] })
    expect(schedule[6]).toMatchObject({ label: 'Sunday', shifts: [] })
  })

  it('treats an unknown availability string as not listed instead of available', () => {
    expect(asAvailability('mystery')).toBe('not_listed')
    expect(asAvailability('low')).toBe('low')
    expect(buildMedicine().strength).toBe('500 mg')
  })
})
