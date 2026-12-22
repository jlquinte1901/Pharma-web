import { IMPORT_STEPS, type ImportStep } from '@/areas/portal/model/imports/helpers'
import { cn } from '@/shared/lib/utils'

export function ImportStepper({
  current,
  maxReachable,
  onSelect,
}: {
  current: ImportStep
  maxReachable: ImportStep
  onSelect?: (step: ImportStep) => void
}) {
  return (
    <nav aria-label="Import steps">
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {IMPORT_STEPS.map((label, index) => {
          const step = (index + 1) as ImportStep
          const active = step === current
          const complete = step < current
          const clickable = Boolean(onSelect) && step <= maxReachable && !active
          const className = cn(
            'flex h-full w-full items-center gap-1.5 rounded-lg border px-3 py-2 text-left text-xs font-medium sm:text-sm',
            active
              ? 'border-primary bg-primary/5 text-primary'
              : complete
                ? 'bg-card text-status-in-stock'
                : 'bg-card text-muted-foreground',
            clickable && 'hover:bg-muted',
          )
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : complete
                      ? 'bg-status-in-stock/10 text-status-in-stock'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {step}
              </span>
              <span>{label}</span>
            </>
          )

          return (
            <li key={label}>
              {clickable ? (
                <button
                  type="button"
                  className={className}
                  aria-current={active ? 'step' : undefined}
                  onClick={() => onSelect?.(step)}
                >
                  {content}
                </button>
              ) : (
                <div className={className} aria-current={active ? 'step' : undefined}>
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
