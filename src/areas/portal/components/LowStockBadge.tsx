export function LowStockBadge({ className }: { className?: string }) {
  return (
    <span
      data-low-stock="true"
      className={
        className ??
        'inline-flex items-center rounded-full bg-status-low/10 px-2 py-0.5 text-[11px] font-medium text-status-low'
      }
    >
      Low stock
    </span>
  )
}
