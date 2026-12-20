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

function isProtectedArea(pathname: string): boolean {
  return (
    pathname === routes.portal ||
    pathname.startsWith(`${routes.portal}/`) ||
    pathname === routes.admin ||
    pathname.startsWith(`${routes.admin}/`)
  )
}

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
    if (typeof window === 'undefined' || import.meta.env.MODE === 'test') {
      return
    }

    if (window.location.pathname.startsWith(routes.forbidden)) {
      return
    }

    // Public customer pages are anonymous: a failed session or permission check
    // must never pull a customer into the pharmacy portal login flow.
    if (!isProtectedArea(window.location.pathname)) {
      return
    }

    if (response.status === 401) {
      if (authPaths.some((path) => window.location.pathname.startsWith(path))) {
        return
      }

      const redirect = `${window.location.pathname}${window.location.search}`
      window.location.assign(`${routes.login}?redirect=${encodeURIComponent(redirect)}`)
    }

    if (
      response.status === 403 &&
      !authPaths.some((path) => window.location.pathname.startsWith(path))
    ) {
      const from = `${window.location.pathname}${window.location.search}`
      window.location.assign(`${routes.forbidden}?from=${encodeURIComponent(from)}`)
    }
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
