import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { StockAdjustmentDialog } from '@/areas/portal/components/StockAdjustmentDialog'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import { buildAdjustmentResult, buildInventoryItem, buildMovement } from '@/test/fixtures/portal'
import { server } from '@/test/msw/server'

const ADJUST_URL =
  '*/api/v1/tenant/organizations/org-a/branches/branch-1/inventory/item-1/adjustments'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function renderDialog(item: InventoryItem = buildInventoryItem()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const onAdjusted = vi.fn()
  const onOpenChange = vi.fn()

  function Harness() {
    const [open, setOpen] = useState(true)

    return (
      <StockAdjustmentDialog
        organizationId="org-a"
        branchId="branch-1"
        item={item}
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next)
          setOpen(next)
        }}
        onAdjusted={onAdjusted}
      />
    )
  }

  render(
    <QueryClientProvider client={queryClient}>
      <Harness />
    </QueryClientProvider>,
  )

  return { onAdjusted, onOpenChange }
}

describe('StockAdjustmentDialog', () => {
  it('previews the result, blocks negative stock, and submits a correction with an idempotency key', async () => {
    const captured: { key: string; body: unknown }[] = []

    server.use(
      http.post(ADJUST_URL, async ({ request }) => {
        captured.push({
          key: request.headers.get('Idempotency-Key') ?? '',
          body: await request.json(),
        })

        return HttpResponse.json(
          {
            data: buildAdjustmentResult({
              movement: buildMovement({
                type: 'correction',
                quantity_delta: -4,
                quantity_after: 6,
                reason: 'Broken strip',
              }),
              item: buildInventoryItem({ quantity: 6 }),
            }),
          },
          { status: 201 },
        )
      }),
    )

    const { onAdjusted, onOpenChange } = renderDialog()
    const user = userEvent.setup()

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Enter a quantity to see the resulting stock/i)).toBeInTheDocument()

    const save = screen.getByRole('button', { name: 'Save adjustment' })
    expect(save).toBeDisabled()

    await user.selectOptions(screen.getByLabelText('Adjustment type'), 'sale_adjustment')
    await user.type(screen.getByLabelText('Quantity sold or used'), '15')

    expect(screen.getByText(/Cannot reduce below 0 — only 10 tablet on hand/i)).toBeInTheDocument()
    expect(save).toBeDisabled()

    await user.selectOptions(screen.getByLabelText('Adjustment type'), 'correction')
    await user.type(screen.getByLabelText(/Quantity change/), '-4')

    expect(screen.getByText(/10 tablet → 6 tablet/)).toBeInTheDocument()
    expect(save).toBeEnabled()

    await user.type(screen.getByLabelText('Reason (optional)'), 'Broken strip')
    await user.click(save)

    await waitFor(() => expect(onAdjusted).toHaveBeenCalledTimes(1))
    expect(onAdjusted).toHaveBeenCalledWith(
      expect.objectContaining({
        movement: expect.objectContaining({ type: 'correction', quantity_delta: -4 }),
        item: expect.objectContaining({ quantity: 6 }),
      }),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(captured).toHaveLength(1)
    expect(captured[0].key).toMatch(UUID_PATTERN)
    expect(captured[0].body).toEqual({
      type: 'correction',
      quantity_delta: -4,
      reason: 'Broken strip',
    })
  })

  it('sends one request on a rapid double-submit and blocks closing while saving', async () => {
    const requests: { key: string; body: unknown }[] = []
    let resolveResponse: (() => void) | null = null

    server.use(
      http.post(ADJUST_URL, async ({ request }) => {
        requests.push({
          key: request.headers.get('Idempotency-Key') ?? '',
          body: await request.json(),
        })

        await new Promise<void>((resolve) => {
          resolveResponse = resolve
        })

        return HttpResponse.json(
          {
            data: buildAdjustmentResult({
              movement: buildMovement({
                type: 'receipt',
                quantity_delta: 5,
                quantity_after: 15,
                reason: null,
              }),
              item: buildInventoryItem({ quantity: 15 }),
            }),
          },
          { status: 201 },
        )
      }),
    )

    const { onAdjusted, onOpenChange } = renderDialog()
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Quantity received'), '5')
    const save = screen.getByRole('button', { name: 'Save adjustment' })

    act(() => {
      save.click()
      save.click()
    })

    await waitFor(() => expect(requests).toHaveLength(1))
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    expect(requests[0].key).toMatch(UUID_PATTERN)
    expect(requests[0].body).toEqual({
      type: 'receipt',
      quantity_delta: 5,
      reason: null,
    })

    act(() => {
      save.click()
    })
    expect(requests).toHaveLength(1)

    await act(async () => {
      resolveResponse?.()
    })

    await waitFor(() => expect(onAdjusted).toHaveBeenCalledTimes(1))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(requests).toHaveLength(1)
  })

  it('reuses the key when retrying the same payload and rotates it after the payload changes', async () => {
    const keys: string[] = []
    let attempts = 0

    server.use(
      http.post(ADJUST_URL, async ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key') ?? '')
        attempts += 1

        if (attempts <= 2) {
          return HttpResponse.json({ message: 'Temporary failure.' }, { status: 500 })
        }

        return HttpResponse.json(
          {
            data: buildAdjustmentResult({
              movement: buildMovement({ quantity_delta: 6, quantity_after: 16, reason: null }),
              item: buildInventoryItem({ quantity: 16 }),
            }),
          },
          { status: 201 },
        )
      }),
    )

    const { onAdjusted } = renderDialog()
    const user = userEvent.setup()
    const amount = screen.getByLabelText('Quantity received')

    await user.type(amount, '5')
    await user.click(screen.getByRole('button', { name: 'Save adjustment' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary failure.')
    expect(keys).toHaveLength(1)
    expect(keys[0]).toMatch(UUID_PATTERN)

    await user.click(screen.getByRole('button', { name: 'Save adjustment' }))
    await waitFor(() => expect(keys).toHaveLength(2))
    expect(keys[1]).toBe(keys[0])

    await user.clear(amount)
    await user.type(amount, '6')
    await user.click(screen.getByRole('button', { name: 'Save adjustment' }))

    await waitFor(() => expect(onAdjusted).toHaveBeenCalledTimes(1))
    expect(keys).toHaveLength(3)
    expect(keys[2]).not.toBe(keys[0])
    expect(keys[2]).toMatch(UUID_PATTERN)
  })

  it('supports setting an exact quantity and warns when it becomes out of stock', async () => {
    const captured: { body: unknown }[] = []

    server.use(
      http.post(ADJUST_URL, async ({ request }) => {
        captured.push({ body: await request.json() })

        return HttpResponse.json(
          {
            data: buildAdjustmentResult({
              movement: buildMovement({
                type: 'correction',
                quantity_delta: -10,
                quantity_after: 0,
                reason: null,
              }),
              item: buildInventoryItem({
                quantity: 0,
                availability: 'out_of_stock',
                freshness: 'fresh',
              }),
            }),
          },
          { status: 201 },
        )
      }),
    )

    const { onAdjusted } = renderDialog()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Set exact quantity' }))
    await user.type(screen.getByLabelText('New quantity on hand'), '0')

    expect(
      screen.getByText('After saving, this item will show as out of stock.'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save adjustment' }))

    await waitFor(() => expect(onAdjusted).toHaveBeenCalledTimes(1))
    expect(captured[0].body).toEqual({
      type: 'receipt',
      set_quantity: 0,
      reason: null,
    })
  })
})
