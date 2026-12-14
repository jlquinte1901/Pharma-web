export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? '/api',
  sanctumUrl: import.meta.env.VITE_SANCTUM_URL ?? '/sanctum/csrf-cookie',
} as const
