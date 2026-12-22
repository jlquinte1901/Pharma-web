import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { SearchBar } from '@/areas/customer/components/SearchBar'
import { buildSuggestion } from '@/test/fixtures/customer'
import { server } from '@/test/msw/server'

function renderSearchBar(overrides: Partial<Parameters<typeof SearchBar>[0]> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const props: Parameters<typeof SearchBar>[0] = {
    initialQuery: '',
    strength: '',
    form: '',
    onSearch: vi.fn(),
    onSelectSuggestion: vi.fn(),
    onClearStrength: vi.fn(),
    onClearForm: vi.fn(),
    onQueryEdited: vi.fn(),
    ...overrides,
  }

  render(
    <QueryClientProvider client={queryClient}>
      <SearchBar {...props} />
    </QueryClientProvider>,
  )

  return props
}

describe('SearchBar autocomplete', () => {
  it('debounces suggestions by 250 ms and applies the picked suggestion', async () => {
    const requested: string[] = []
    const suggestion = buildSuggestion()

    server.use(
      http.get('*/api/v1/public/medicines/suggest', ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? ''
        requested.push(q)

        return HttpResponse.json({
          data: q.startsWith('par') ? [suggestion] : [],
        })
      }),
    )

    const props = renderSearchBar()
    const user = userEvent.setup()
    const input = screen.getByRole('combobox', { name: /search for a medicine/i })

    await user.type(input, 'par')

    const option = await screen.findByRole('option', {
      name: /Paracetamol 500 mg tablet/i,
    })
    expect(option).toHaveTextContent('500 mg')
    expect(option).toHaveTextContent('tablet')
    expect(requested).toEqual(['par'])

    await user.click(option)

    expect(props.onSelectSuggestion).toHaveBeenCalledWith(suggestion)
    expect(input).toHaveValue('Paracetamol')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('aborts the in-flight suggestion request when the typed query changes', async () => {
    const requested: string[] = []
    const aborted: string[] = []
    const suggestion = buildSuggestion()

    server.use(
      http.get('*/api/v1/public/medicines/suggest', async ({ request }) => {
        const q = new URL(request.url).searchParams.get('q') ?? ''
        requested.push(q)

        if (q === 'par') {
          await new Promise<void>((resolve) => {
            if (request.signal.aborted) {
              aborted.push(q)
              resolve()
              return
            }

            request.signal.addEventListener(
              'abort',
              () => {
                aborted.push(q)
                resolve()
              },
              { once: true },
            )
          })

          return HttpResponse.json({ data: [] })
        }

        return HttpResponse.json({ data: [suggestion] })
      }),
    )

    renderSearchBar()
    const user = userEvent.setup()
    const input = screen.getByRole('combobox', { name: /search for a medicine/i })

    await user.type(input, 'par')
    await waitFor(() => expect(requested).toContain('par'))

    await user.type(input, 'ac')

    await waitFor(() => expect(aborted).toContain('par'))
    expect(
      await screen.findByRole('option', { name: /Paracetamol 500 mg tablet/i }),
    ).toBeInTheDocument()
    expect(requested).toContain('parac')
  })

  it('shows removable strength and form chips and clears them when typing a new query', async () => {
    server.use(http.get('*/api/v1/public/medicines/suggest', () => HttpResponse.json({ data: [] })))

    const props = renderSearchBar({
      initialQuery: 'Paracetamol',
      strength: '500 mg',
      form: 'tablet',
    })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Remove strength filter 500 mg' }))
    expect(props.onClearStrength).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Remove form filter tablet' }))
    expect(props.onClearForm).toHaveBeenCalledTimes(1)

    const input = screen.getByRole('combobox', { name: /search for a medicine/i })
    await user.type(input, 'x')
    expect(props.onQueryEdited).toHaveBeenCalledTimes(1)
  })

  it('requires at least two characters before searching', async () => {
    server.use(http.get('*/api/v1/public/medicines/suggest', () => HttpResponse.json({ data: [] })))

    const props = renderSearchBar({ initialQuery: 'p' })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: /^search$/i }))

    expect(screen.getByRole('alert')).toHaveTextContent('Type at least 2 characters to search.')
    expect(props.onSearch).not.toHaveBeenCalled()
  })
})
