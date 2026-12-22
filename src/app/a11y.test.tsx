import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import axe from 'axe-core'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { CustomerLocationProvider } from '@/areas/customer/components/CustomerLocationProvider'
import { SearchPage } from '@/areas/customer/pages/SearchPage'
import { LoginPage } from '@/areas/portal/pages/LoginPage'

async function expectNoAxeViolations() {
  const results = await axe.run(document.body, {
    rules: {
      // jsdom has no layout engine, so colour contrast cannot be measured here.
      'color-contrast': { enabled: false },
    },
  })

  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([])
}

describe('accessibility smoke checks (axe)', () => {
  it('customer home has no detectable accessibility violations', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              path="/"
              element={
                <CustomerLocationProvider>
                  <SearchPage />
                </CustomerLocationProvider>
              }
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Check reported medicine availability before you travel.',
      }),
    ).toBeInTheDocument()

    await expectNoAxeViolations()
  })

  it('portal login has no detectable accessibility violations', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/portal/login']}>
          <Routes>
            <Route path="/portal/login" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()

    await expectNoAxeViolations()
  })
})
