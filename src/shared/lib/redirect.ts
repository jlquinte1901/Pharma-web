import { routes } from '@/shared/lib/routes'

export function safeRedirect(value: string | null, fallback = routes.tenant): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return fallback
  }

  return value
}

export function loginRedirectPath(pathname: string, search: string): string {
  const target = `${pathname}${search}`

  return `${routes.login}?redirect=${encodeURIComponent(target)}`
}
