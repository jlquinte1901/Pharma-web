import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { server } from '@/test/msw/server'
import { TwoFactorChallengePage } from '@/areas/portal/pages/TwoFactorChallengePage'

function renderChallenge() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/portal/two-factor-challenge']}>
        <Routes>
          <Route path="/portal/two-factor-challenge" element={<TwoFactorChallengePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('TwoFactorChallengePage', () => {
  it('shows an invalid code error and supports recovery-code mode', async () => {
    server.use(
      http.post('*/api/v1/auth/two-factor-challenge', () =>
        HttpResponse.json(
          {
            message: 'The provided two factor authentication code was invalid.',
            code: 'validation_failed',
            errors: { code: ['The provided two factor authentication code was invalid.'] },
          },
          { status: 422 },
        ),
      ),
    )

    const user = userEvent.setup()
    renderChallenge()

    await user.type(screen.getByLabelText('Authentication code'), '000000')
    await user.click(screen.getByRole('button', { name: 'Verify' }))

    expect(
      await screen.findAllByText('The provided two factor authentication code was invalid.'),
    ).not.toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Use a recovery code' }))

    expect(screen.getByLabelText('Recovery code')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use an authenticator code' })).toBeInTheDocument()
  })
})
