import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach } from 'vitest'
import { server } from './msw/server'

// Async UI updates can take longer than the default 1s on loaded CI runners.
configure({ asyncUtilTimeout: 3000 })

// Start before test modules import the API client, because openapi-fetch
// captures the global fetch implementation when the client is created.
server.listen({ onUnhandledRequest: 'error' })

afterEach(() => {
  cleanup()
  server.resetHandlers()
})

afterAll(() => server.close())
