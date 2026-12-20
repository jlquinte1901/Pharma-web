import createClient from 'openapi-fetch'
import { env } from '@/shared/lib/env'
import { routes } from '@/shared/lib/routes'
import type { paths } from './schema'

export const api = createClient<paths>({
  baseUrl: env.apiBaseUrl,
  credentials: 'include',
  headers: {
    Accept: 'application/json',
  },
})

const authPaths = [
  '/portal/login',
  '/portal/forgot-password',
  '/portal/reset-password',
  '/portal/accept-invite',
  '/portal/two-factor-challenge',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/accept-invite',
  '/accept-invitation',
  '/two-factor-challenge',
]

api.use({
  onRequest({ request }) {
    if (typeof document === 'undefined') {
      return request
    }

    const method = request.method.toUpperCase()

    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      return request
    }

    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)

    if (match?.[1]) {
      request.headers.set('X-XSRF-TOKEN', decodeURIComponent(match[1]))
    }

    return request
  },
  onResponse({ response }) {
    if (response.status !== 401 || typeof window === 'undefined') {
      return
    }

    if (authPaths.some((path) => window.location.pathname.startsWith(path))) {
      return
    }

    const redirect = `${window.location.pathname}${window.location.search}`
    window.location.assign(`${routes.login}?redirect=${encodeURIComponent(redirect)}`)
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
