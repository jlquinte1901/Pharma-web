import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN_IDLE_TIMEOUT_MS, useAdminIdleTimeout } from '@/areas/admin/hooks/useAdminIdleTimeout'

describe('admin idle timeout', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('signs out after the short idle period and resets on activity', () => {
    const onTimeout = vi.fn()
    renderHook(() => useAdminIdleTimeout(onTimeout))

    act(() => {
      vi.advanceTimersByTime(ADMIN_IDLE_TIMEOUT_MS - 1000)
    })
    expect(onTimeout).not.toHaveBeenCalled()

    act(() => {
      window.dispatchEvent(new Event('mousemove'))
      vi.advanceTimersByTime(ADMIN_IDLE_TIMEOUT_MS - 1)
    })
    expect(onTimeout).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(onTimeout).toHaveBeenCalledTimes(1)
  })
})
