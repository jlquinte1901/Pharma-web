import { useEffect, useRef } from 'react'

export const ADMIN_IDLE_TIMEOUT_MS = 15 * 60 * 1000

const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const

/**
 * Signs a platform admin out after a short idle period. Any pointer, key, or
 * scroll activity resets the timer.
 */
export function useAdminIdleTimeout(
  onTimeout: () => void,
  timeoutMs: number = ADMIN_IDLE_TIMEOUT_MS,
): void {
  const callbackRef = useRef(onTimeout)

  useEffect(() => {
    callbackRef.current = onTimeout
  }, [onTimeout])

  useEffect(() => {
    let timer = window.setTimeout(() => callbackRef.current(), timeoutMs)

    const reset = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => callbackRef.current(), timeoutMs)
    }

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, reset, { passive: true })
    }

    return () => {
      window.clearTimeout(timer)
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, reset)
      }
    }
  }, [timeoutMs])
}
