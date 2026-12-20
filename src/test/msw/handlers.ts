import { http, HttpResponse } from 'msw'

export const handlers = [
  http.get('*/sanctum/csrf-cookie', () => new HttpResponse(null, { status: 204 })),
]
