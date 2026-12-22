import { Button } from '@/shared/ui/button'

export function AdminPagination({
  page,
  lastPage,
  total,
  onPageChange,
  label = 'items',
}: {
  page: number
  lastPage: number
  total: number
  onPageChange: (page: number) => void
  label?: string
}) {
  if (lastPage <= 1) {
    return (
      <p className="text-xs text-muted-foreground">
        {total} {label}
      </p>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <p className="text-xs text-muted-foreground">
        Page {page} of {lastPage} · {total} {label}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page >= lastPage}
          onClick={() => onPageChange(Math.min(lastPage, page + 1))}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
