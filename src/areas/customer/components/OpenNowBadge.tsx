import { Clock } from 'lucide-react'
import { openNowLabel } from '@/areas/customer/model/discovery/format'
import { cn } from '@/shared/lib/utils'

export function OpenNowBadge({ isOpenNow }: { isOpenNow: boolean | null | undefined }) {
  const label = openNowLabel(isOpenNow)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
        isOpenNow === true
          ? 'bg-status-in-stock/10 text-status-in-stock'
          : isOpenNow === false
            ? 'bg-muted text-muted-foreground'
            : 'bg-muted text-muted-foreground',
      )}
    >
      <Clock aria-hidden="true" className="size-3" />
      {label}
    </span>
  )
}
