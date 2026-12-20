export type ApiErrorPayload = {
  message?: string
  code?: string
  errors?: Record<string, string[]>
  request_id?: string | null
}

export class ApiError extends Error {
  readonly status: number

  readonly code: string

  readonly errors: Record<string, string[]>

  readonly requestId: string | null

  constructor(
    message: string,
    status: number,
    code: string,
    errors: Record<string, string[]> = {},
    requestId: string | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
    this.requestId = requestId
  }
}

export function toApiError(error: unknown, response?: Response): ApiError {
  if (error instanceof ApiError) {
    return error
  }

  const status = response?.status ?? 0
  const payload = (typeof error === 'object' && error !== null ? error : {}) as ApiErrorPayload
  const errors = payload.errors ?? {}
  const firstError = Object.values(errors).flat()[0]

  return new ApiError(
    firstError ?? payload.message ?? errorMessageFallback(error, status),
    status,
    payload.code ?? (status === 0 ? 'network_error' : 'server_error'),
    errors,
    payload.request_id ?? response?.headers.get('X-Request-Id') ?? null,
  )
}

function errorMessageFallback(error: unknown, status: number): string {
  if (error instanceof Error && error.message) {
    return error.message
  }

  return status > 0 ? `Request failed (${status}).` : 'Unable to reach the server.'
}

export function apiErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof ApiError) {
    return error.message || fallback
  }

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
  if (error instanceof ApiError) {
    return firstErrors(error.errors)
  }

  if (typeof error !== 'object' || error === null) {
    return {}
  }

  return firstErrors((error as ApiErrorPayload).errors ?? {})
}

function firstErrors(errors: Record<string, string[]>): Record<string, string> {
  const result: Record<string, string> = {}

  for (const [field, messages] of Object.entries(errors)) {
    if (messages[0]) {
      result[field] = messages[0]
    }
  }

  return result
}
