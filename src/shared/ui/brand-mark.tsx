import { cn } from '@/shared/lib/utils'

/**
 * PharmaSpot brand mark: a location pin with a medical cross.
 * Decorative by default; pass `title` when it is the only brand label.
 */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={cn('size-8 shrink-0 text-primary', className)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path
        d="M16 2.25C9.51 2.25 4.25 7.51 4.25 14c0 8.74 11.75 15.75 11.75 15.75S27.75 22.74 27.75 14C27.75 7.51 22.49 2.25 16 2.25Z"
        fill="currentColor"
      />
      <path d="M13.7 8.4h4.6v3.9h3.9v4.6h-3.9v3.9h-4.6v-3.9H9.8v-4.6h3.9V8.4Z" fill="#fff" />
    </svg>
  )
}
