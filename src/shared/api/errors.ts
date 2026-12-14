export type ApiErrorPayload = {
  message?: string
  code?: string
  errors?: Record<string, string[]>
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (typeof error === 'object' && error !== null) {
    const payload = error as ApiErrorPayload

    if (payload.errors) {
      const first = Object.values(payload.errors).flat()[0]

      if (first) {
        return first
      }
    }

    if (payload.message) {
      return payload.message
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  if (typeof error !== 'object' || error === null) {
    return {}
  }

  const payload = error as ApiErrorPayload
  const result: Record<string, string> = {}

  for (const [field, messages] of Object.entries(payload.errors ?? {})) {
    if (messages[0]) {
      result[field] = messages[0]
    }
  }

  return result
}
