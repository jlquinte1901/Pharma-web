export function safeRedirect(value: string | null, fallback = '/app'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return fallback
  }

  return value
}

export function loginRedirectPath(pathname: string, search: string): string {
  const target = `${pathname}${search}`

  return `/login?redirect=${encodeURIComponent(target)}`
}
