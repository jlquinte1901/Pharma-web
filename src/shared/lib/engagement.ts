const ENGAGEMENT_KEY = 'pharmaspot:engagement'
export const ENGAGEMENT_EVENT = 'pharmaspot:engagement'

export function getEngagementCount(): number {
  try {
    const value = Number(window.localStorage.getItem(ENGAGEMENT_KEY) ?? '0')

    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  } catch {
    return 0
  }
}

/**
 * Records a meaningful customer action (for example a completed search or
 * opening a pharmacy). Used to delay the install prompt until the visitor has
 * actually used the app a couple of times.
 */
export function recordEngagement(): number {
  const next = getEngagementCount() + 1

  try {
    window.localStorage.setItem(ENGAGEMENT_KEY, String(next))
  } catch {
    // Storage can be unavailable in private modes; engagement simply stays in-memory.
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<number>(ENGAGEMENT_EVENT, { detail: next }))
  }

  return next
}

export const MEANINGFUL_ENGAGEMENT = 2
