import { z } from 'zod'

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().min(1).default('/api'),
  VITE_MAP_STYLE_URL: z.string().optional(),
  VITE_SANCTUM_URL: z.string().min(1).default('/sanctum/csrf-cookie'),
})

const parsed = envSchema.safeParse(import.meta.env)

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')

  throw new Error(`Invalid frontend environment configuration: ${details}`)
}

export const env = {
  apiBaseUrl: parsed.data.VITE_API_BASE_URL,
  mapStyleUrl: parsed.data.VITE_MAP_STYLE_URL || undefined,
  sanctumUrl: parsed.data.VITE_SANCTUM_URL,
} as const
