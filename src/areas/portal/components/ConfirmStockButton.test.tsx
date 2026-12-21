import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { ConfirmStockButton } from '@/areas/portal/components/ConfirmStockButton'
import { buildAdjustmentResult, buildInventoryItem, buildMovement } from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const CONFIRM_URL =
  '*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory/item-1/confirm-stock'

function renderButton() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const onConfirmed = vi.fn()

  render(
    <QueryClientProvider client={queryClient}>
      <ConfirmStockButton
        organizationId="org-a"
        branchId="branch-1"
        itemId="item-1"
        itemName="Paracetamol 500 mg tablet"
        onConfirmed={onConfirmed}
      />
    </QueryClientProvider>,
  )

  return { onConfirmed, queryClient }
}

describe('ConfirmStockButton', () => {
  it('creates only one confirmation movement on a rapid double-tap and blocks the cooldown click', async () => {
    let requests = 0
    let resolveResponse: (() => void) | null = null

    server.use(
      http.post(CONFIRM_URL, async () => {
        requests += 1

        await new Promise<void>((resolve) => {
          resolveResponse = resolve
        })

        return HttpResponse.json({
          data: buildAdjustmentResult({
            movement: buildMovement({
              type: 'confirmation',
              quantity_delta: 0,
              quantity_after: 10,
              reason: 'Stock confirmed',
            }),
            item: buildInventoryItem({
              freshness: 'fresh',
              last_stock_confirmed_at: '2026-12-21T09:00:00Z',
            }),
          }),
        })
      }),
    )

    const { onConfirmed } = renderButton()
    const button = screen.getByRole('button', { name: 'Confirm still accurate' })

    act(() => {
      button.click()
      button.click()
    })

    await waitFor(() => expect(requests).toBe(1))
    expect(screen.getByRole('button', { name: 'Confirming…' })).toBeDisabled()

    await act(async () => {
      resolveResponse?.()
    })

    await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1))
    const confirmed = screen.getByRole('button', { name: 'Confirmed' })
    expect(confirmed).toBeDisabled()

    fireEvent.click(confirmed)
    expect(requests).toBe(1)

    expect(onConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({ type: 'confirmation', quantity_delta: 0 }),
        item: expect.objectContaining({ freshness: 'fresh' }),
      }),
    )
  })

  it('shows an inline error when confirmation fails', async () => {
    server.use(
      http.post(CONFIRM_URL, () =>
        HttpResponse.json({ message: 'Could not confirm stock.' }, { status: 500 }),
      ),
    )

    const { onConfirmed } = renderButton()

    fireEvent.click(screen.getByRole('button', { name: 'Confirm still accurate' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not confirm stock.')
    expect(onConfirmed).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Confirm still accurate' })).toBeEnabled()
  })
})
