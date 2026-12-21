import { useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { useConfirmStock } from '@/areas/portal/api/inventoryMutations'
import type { StockAdjustmentResult } from '@/areas/portal/model/inventory/stock'
import { apiErrorMessage } from '@/shared/api/errors'
import { Button } from '@/shared/ui/button'

const CONFIRMED_COOLDOWN_MS = 1500

type ConfirmStockButtonProps = {
  organizationId: string
  branchId: string
  itemId: string
  itemName?: string
  size?: 'sm' | 'default'
  variant?: 'outline' | 'ghost' | 'secondary' | 'default'
  className?: string
  onConfirmed?: (result: StockAdjustmentResult) => void
}

/**
 * One-tap "Confirm still accurate". A synchronous in-flight lock plus a short
 * post-success cooldown guarantees rapid double-taps create one movement. The
 * stock quantity/freshness only updates when the server response arrives.
 */
export function ConfirmStockButton({
  organizationId,
  branchId,
  itemId,
  itemName,
  size = 'sm',
  variant = 'outline',
  className,
  onConfirmed,
}: ConfirmStockButtonProps) {
  const confirmStock = useConfirmStock(organizationId, branchId, itemId)
  const inFlightRef = useRef(false)
  const cooldownRef = useRef<number | null>(null)
  const [justConfirmed, setJustConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      if (cooldownRef.current !== null) {
        window.clearTimeout(cooldownRef.current)
      }
    }
  }, [])

  function handleClick() {
    if (inFlightRef.current || justConfirmed) {
      return
    }

    inFlightRef.current = true
    setError(null)

    confirmStock.mutate(undefined, {
      onSuccess: (result) => {
        setJustConfirmed(true)
        cooldownRef.current = window.setTimeout(() => {
          cooldownRef.current = null
          setJustConfirmed(false)
        }, CONFIRMED_COOLDOWN_MS)
        onConfirmed?.(result)
      },
      onError: (caught) => {
        setError(apiErrorMessage(caught, 'Could not confirm stock.'))
      },
      onSettled: () => {
        inFlightRef.current = false
      },
    })
  }

  const busy = confirmStock.isPending || justConfirmed

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <Button
        type="button"
        size={size}
        variant={variant}
        className={className}
        disabled={busy}
        title={itemName ? `Confirm ${itemName} is still accurate` : undefined}
        onClick={handleClick}
      >
        <CheckCircle2
          aria-hidden="true"
          className={justConfirmed ? 'text-status-in-stock' : undefined}
        />
        {confirmStock.isPending
          ? 'Confirming…'
          : justConfirmed
            ? 'Confirmed'
            : 'Confirm still accurate'}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </span>
  )
}
