import { Info } from 'lucide-react'
import { cn } from '@/shared/lib/utils'

const DEFAULT_DISCLAIMER =
  'Availability is reported by pharmacies and may have changed. Please call to confirm.'

export function DisclaimerBanner({
  text = DEFAULT_DISCLAIMER,
  className,
}: {
  text?: string
  className?: string
}) {
  return (
    <div
      role="note"
      className={cn(
        'flex items-start gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-xs text-muted-foreground',
        className,
      )}
    >
      <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      <p>{text}</p>
    </div>
  )
}
