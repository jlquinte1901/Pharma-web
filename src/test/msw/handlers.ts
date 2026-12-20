import { http, HttpResponse } from 'msw'

export const DEFAULT_PUBLIC_CONFIG = {
  data: {
    freshness: { fresh_hours: 48, unknown_after_hours: 168 },
    radius_options_km: [2, 5, 10],
    max_radius_km: 50,
    disclaimer:
      'Availability is reported by pharmacies and may have changed. Please call to confirm.',
  },
  generated_at: '2026-12-20T00:00:00Z',
}

export const handlers = [
  http.get('*/sanctum/csrf-cookie', () => new HttpResponse(null, { status: 204 })),
  http.get('*/api/v1/public/config', () => HttpResponse.json(DEFAULT_PUBLIC_CONFIG)),
]
