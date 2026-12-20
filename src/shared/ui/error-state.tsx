import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/utils'

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  requestId,
  className,
}: {
  title?: string
  message: string
  onRetry?: () => void
  requestId?: string | null
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-8 text-center',
        className,
      )}
    >
      <AlertTriangle aria-hidden="true" className="size-6 text-destructive" />
      <h3 className="mt-2 text-base font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>
      {requestId ? (
        <p className="mt-1 font-mono text-xs text-muted-foreground">Request: {requestId}</p>
      ) : null}
      {onRetry ? (
        <Button className="mt-4" size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  )
}
