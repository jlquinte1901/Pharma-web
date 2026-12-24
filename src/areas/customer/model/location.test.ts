import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeviceLocationError, requestDeviceLocation } from '@/areas/customer/model/location'

const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation')
const originalPermissions = Object.getOwnPropertyDescriptor(navigator, 'permissions')

function setNavigatorGeolocation(value: unknown) {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value })
}

function setNavigatorPermissions(value: unknown) {
  Object.defineProperty(navigator, 'permissions', { configurable: true, value })
}

function restoreNavigator() {
  if (originalGeolocation) {
    Object.defineProperty(navigator, 'geolocation', originalGeolocation)
  } else {
    delete (navigator as unknown as Record<string, unknown>).geolocation
  }

  if (originalPermissions) {
    Object.defineProperty(navigator, 'permissions', originalPermissions)
  } else {
    delete (navigator as unknown as Record<string, unknown>).permissions
  }
}

function position(lat: number, lng: number): GeolocationPosition {
  return { coords: { latitude: lat, longitude: lng } } as GeolocationPosition
}

describe('requestDeviceLocation', () => {
  beforeEach(() => {
    setNavigatorPermissions({
      query: vi.fn().mockResolvedValue({ state: 'granted' }),
    })
  })

  afterEach(() => {
    restoreNavigator()
  })

  it('returns a recently cached fix immediately on the first attempt', async () => {
    const getCurrentPosition = vi.fn(
      (success: PositionCallback, _error?: PositionErrorCallback, options?: PositionOptions) => {
        expect(options).toMatchObject({
          enableHighAccuracy: false,
          timeout: 3_500,
          maximumAge: 600_000,
        })
        success(position(8.9475, 125.5406))
      },
    )
    setNavigatorGeolocation({ getCurrentPosition })

    await expect(requestDeviceLocation()).resolves.toEqual({ lat: 8.9475, lng: 125.5406 })
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('retries with a fresh fix when the cached attempt times out', async () => {
    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((_success: PositionCallback, error: PositionErrorCallback) => {
        error({ code: 3 } as GeolocationPositionError)
      })
      .mockImplementationOnce(
        (success: PositionCallback, _error?: PositionErrorCallback, options?: PositionOptions) => {
          expect(options).toMatchObject({
            enableHighAccuracy: false,
            timeout: 15_000,
            maximumAge: 60_000,
          })
          success(position(8.95, 125.55))
        },
      )
    setNavigatorGeolocation({ getCurrentPosition })

    await expect(requestDeviceLocation()).resolves.toEqual({ lat: 8.95, lng: 125.55 })
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
  })

  it('fails immediately when the browser permission is explicitly denied', async () => {
    setNavigatorPermissions({
      query: vi.fn().mockResolvedValue({ state: 'denied' }),
    })
    const getCurrentPosition = vi.fn()
    setNavigatorGeolocation({ getCurrentPosition })

    await expect(requestDeviceLocation()).rejects.toMatchObject({ code: 'denied' })
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('reports a timeout only after both attempts time out', async () => {
    const getCurrentPosition = vi.fn((_success: PositionCallback, error: PositionErrorCallback) => {
      error({ code: 3 } as GeolocationPositionError)
    })
    setNavigatorGeolocation({ getCurrentPosition })

    const error = await requestDeviceLocation().catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(DeviceLocationError)
    expect(error).toMatchObject({ code: 'timeout' })
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
  })
})
