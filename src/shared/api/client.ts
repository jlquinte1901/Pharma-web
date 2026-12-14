import createClient from 'openapi-fetch'
import { env } from '@/shared/config/env'
import type { paths } from './schema'

export const api = createClient<paths>({
  baseUrl: env.apiUrl,
  credentials: 'include',
  headers: {
    Accept: 'application/json',
  },
})

const authPaths = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/accept-invite',
  '/accept-invitation',
  '/two-factor-challenge',
]

api.use({
  onResponse({ response }) {
    if (response.status !== 401 || typeof window === 'undefined') {
      return
    }

    if (authPaths.some((path) => window.location.pathname.startsWith(path))) {
      return
    }

    const redirect = `${window.location.pathname}${window.location.search}`
    window.location.assign(`/login?redirect=${encodeURIComponent(redirect)}`)
  },
})

/**
 * Sanctum SPA requests must obtain the CSRF cookie before state-changing calls.
 */
export async function ensureCsrfCookie(): Promise<void> {
  const response = await fetch(env.sanctumUrl, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new Error(`Unable to obtain the CSRF cookie (${response.status}).`)
  }
}
