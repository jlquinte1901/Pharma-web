import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useAdjustStock } from '@/areas/portal/api/inventoryMutations'
import type { InventoryItem } from '@/areas/portal/model/inventory/types'
import {
  ADJUSTMENT_TYPES,
  adjustmentInputHint,
  adjustmentInputLabel,
  computeAdjustmentPreview,
  type AdjustmentMethod,
  type AdjustmentType,
  type StockAdjustmentResult,
} from '@/areas/portal/model/inventory/stock'
import { ApiError, apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import {
  getOrCreateIdempotencyKey,
  resetIdempotencyKey,
  type IdempotencyKeyStore,
} from '@/shared/lib/idempotency'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type StockAdjustmentDialogProps = {
  organizationId: string
  branchId: string
  item: InventoryItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdjusted?: (result: StockAdjustmentResult) => void
}

const SELECT_CLASS =
  'h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

export function StockAdjustmentDialog({
  organizationId,
  branchId,
  item,
  open,
  onOpenChange,
  onAdjusted,
}: StockAdjustmentDialogProps) {
  const fieldId = useId()
  const adjust = useAdjustStock(organizationId, branchId, item?.id ?? '')
  const keyStore = useRef<IdempotencyKeyStore>({ current: null })
  const inFlightRef = useRef(false)

  const [type, setType] = useState<AdjustmentType>('receipt')
  const [method, setMethod] = useState<AdjustmentMethod>('delta')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) {
      inFlightRef.current = false
      setSubmitting(false)
      return
    }

    setType('receipt')
    setMethod('delta')
    setAmount('')
    setReason('')
    setFormError(null)
    setServerFieldErrors({})
    keyStore.current = { current: null }
  }, [open, item?.id])

  const draft = useMemo(() => ({ type, method, amount, reason }), [type, method, amount, reason])
  const preview = useMemo(
    () => (item ? computeAdjustmentPreview(item, draft) : null),
    [item, draft],
  )

  if (!item || !preview) {
    return null
  }

  const submitDisabled =
    submitting || preview.payload === null || preview.error !== null || preview.isNoChange
  const currentType = ADJUSTMENT_TYPES.find((option) => option.value === type)

  function handleDialogOpenChange(next: boolean) {
    if (!next && inFlightRef.current) {
      return
    }

    onOpenChange(next)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (inFlightRef.current) {
      return
    }

    const latest = computeAdjustmentPreview(item as InventoryItem, { type, method, amount, reason })

    if (!latest.payload) {
      setFormError(latest.error ?? 'Enter a quantity to adjust.')
      return
    }

    const payload = latest.payload
    const idempotencyKey = getOrCreateIdempotencyKey(keyStore.current, payload)

    inFlightRef.current = true
    setSubmitting(true)
    setFormError(null)
    setServerFieldErrors({})

    try {
      const result = await adjust.mutateAsync({ payload, idempotencyKey })
      resetIdempotencyKey(keyStore.current)
      onAdjusted?.(result)
      onOpenChange(false)
    } catch (caught) {
      setFormError(apiErrorMessage(caught, 'Could not save the stock adjustment.'))
      setServerFieldErrors(apiFieldErrors(caught))

      if (caught instanceof ApiError && caught.status === 409) {
        // The payload changed after a prior request used this key; the next
        // submit must use a fresh key.
        resetIdempotencyKey(keyStore.current)
      }
    } finally {
      inFlightRef.current = false
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent showCloseButton={!submitting} className="sm:max-w-lg">
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Adjust stock</DialogTitle>
            <DialogDescription>
              {item.local_name} · currently {item.quantity} {item.unit} on hand.
            </DialogDescription>
          </DialogHeader>

          {formError ? (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-1">
            <Label htmlFor={`${fieldId}-type`}>Adjustment type</Label>
            <select
              id={`${fieldId}-type`}
              className={SELECT_CLASS}
              value={type}
              disabled={submitting}
              onChange={(event) => {
                setType(event.target.value as AdjustmentType)
                setAmount('')
                setFormError(null)
              }}
            >
              {ADJUSTMENT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {currentType ? (
              <p className="text-xs text-muted-foreground">{currentType.description}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <span className="text-sm font-medium">How do you want to change it?</span>
            <div
              role="group"
              aria-label="Adjustment method"
              className="grid grid-cols-2 gap-1 rounded-lg border bg-muted/40 p-1"
            >
              {(
                [
                  { value: 'delta', label: 'Change by amount' },
                  { value: 'set', label: 'Set exact quantity' },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={method === option.value}
                  disabled={submitting}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors sm:text-sm',
                    method === option.value
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                  onClick={() => {
                    setMethod(option.value)
                    setAmount('')
                    setFormError(null)
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${fieldId}-amount`}>{adjustmentInputLabel(type, method)}</Label>
            <Input
              id={`${fieldId}-amount`}
              inputMode="numeric"
              autoComplete="off"
              placeholder={type === 'correction' && method === 'delta' ? 'e.g. -3' : '0'}
              value={amount}
              disabled={submitting}
              aria-invalid={preview.error ? true : undefined}
              onChange={(event) => {
                setAmount(event.target.value)
                setFormError(null)
              }}
            />
            <p className="text-xs text-muted-foreground">{adjustmentInputHint(type, method)}</p>
            {serverFieldErrors.quantity_delta ? (
              <p className="text-xs text-destructive">{serverFieldErrors.quantity_delta}</p>
            ) : null}
            {serverFieldErrors.set_quantity ? (
              <p className="text-xs text-destructive">{serverFieldErrors.set_quantity}</p>
            ) : null}
          </div>

          <div className="space-y-1">
            <Label htmlFor={`${fieldId}-reason`}>Reason (optional)</Label>
            <Input
              id={`${fieldId}-reason`}
              maxLength={255}
              placeholder="e.g. Delivery INV-1234, physical count, expired batch"
              value={reason}
              disabled={submitting}
              onChange={(event) => setReason(event.target.value)}
            />
            {serverFieldErrors.reason ? (
              <p className="text-xs text-destructive">{serverFieldErrors.reason}</p>
            ) : null}
          </div>

          <div
            role="status"
            aria-live="polite"
            className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm"
          >
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Result preview
            </p>
            <p className="font-medium">
              {item.quantity} {item.unit} →{' '}
              {preview.after === null ? '—' : `${preview.after} ${item.unit}`}
              {preview.delta !== null && preview.delta !== 0 ? (
                <span className="ml-1 text-xs text-muted-foreground">
                  ({preview.delta > 0 ? '+' : '−'}
                  {Math.abs(preview.delta)})
                </span>
              ) : null}
            </p>

            {preview.error ? (
              <p role="alert" className="text-xs font-medium text-destructive">
                {preview.error}
              </p>
            ) : preview.after === null ? (
              <p className="text-xs text-muted-foreground">
                Enter a quantity to see the resulting stock.
              </p>
            ) : preview.isNoChange ? (
              <p className="text-xs text-muted-foreground">
                New quantity matches current stock. Use “Confirm still accurate” if nothing changed.
              </p>
            ) : preview.willBeOutOfStock ? (
              <p className="text-xs font-medium text-status-out">
                After saving, this item will show as out of stock.
              </p>
            ) : preview.willBeLowStock ? (
              <p className="text-xs font-medium text-status-low">
                At or below the low-stock threshold ({item.low_stock_threshold} {item.unit}).
              </p>
            ) : null}

            {item.availability_mode === 'status_only' ? (
              <p className="text-xs text-muted-foreground">
                This item uses manual availability status. Quantity is recorded, but availability
                stays as set until you edit the item.
              </p>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Saving resets freshness to “Updated recently” for customers.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => handleDialogOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitDisabled}>
              {submitting ? 'Saving…' : 'Save adjustment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
