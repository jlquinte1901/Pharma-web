import { AlertTriangle, CheckCircle2, HelpCircle, MinusCircle, XCircle } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

export type AvailabilityValue = 'in_stock' | 'low' | 'out_of_stock' | 'not_listed'

const CONFIG: Record<
  AvailabilityValue,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  in_stock: {
    label: 'In stock',
    className: 'bg-status-in-stock/10 text-status-in-stock border-status-in-stock/25',
    Icon: CheckCircle2,
  },
  low: {
    label: 'Low stock',
    className: 'bg-status-low/10 text-status-low border-status-low/30',
    Icon: AlertTriangle,
  },
  out_of_stock: {
    label: 'Out of stock',
    className: 'bg-status-out/10 text-status-out border-status-out/30',
    Icon: XCircle,
  },
  not_listed: {
    label: 'Not listed',
    className: 'bg-status-not-listed/10 text-status-not-listed border-status-not-listed/25',
    Icon: MinusCircle,
  },
}

export function AvailabilityBadge({
  availability,
  className,
}: {
  availability: AvailabilityValue
  className?: string
}) {
  const config = CONFIG[availability]
  const Icon = config.Icon

  return (
    <span
      data-status={availability}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        config.className,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {config.label}
    </span>
  )
}

export function UnknownAvailabilityBadge({ className }: { className?: string }) {
  return (
    <span
      data-status="unknown"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-status-unknown/25 bg-status-unknown/10 px-2.5 py-1 text-xs font-medium text-status-unknown',
        className,
      )}
    >
      <HelpCircle aria-hidden="true" className="size-3.5" />
      Availability unknown
    </span>
  )
}
