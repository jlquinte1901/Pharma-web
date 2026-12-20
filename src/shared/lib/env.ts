const rawEnv = import.meta.env as Record<string, string | undefined>

function readString(key: string, fallback?: string): string | undefined {
  const value = rawEnv[key]

  if (value === undefined || value.trim() === '') {
    return fallback
  }

  return value
}

const apiBaseUrl = readString('VITE_API_BASE_URL', '/api')
const sanctumUrl = readString('VITE_SANCTUM_URL', '/sanctum/csrf-cookie')

if (!apiBaseUrl || !sanctumUrl) {
  throw new Error('Invalid frontend environment configuration: API and Sanctum URLs are required.')
}

export const env = {
  apiBaseUrl,
  mapStyleUrl: readString('VITE_MAP_STYLE_URL'),
  sanctumUrl,
} as const
