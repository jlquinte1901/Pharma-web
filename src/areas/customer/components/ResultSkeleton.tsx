export function ResultSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Loading search results…</span>
      <div aria-hidden="true" className="space-y-2 px-0.5">
        <div className="h-4 w-52 animate-pulse rounded-full bg-slate-200" />
        <div className="h-3 w-72 max-w-full animate-pulse rounded-full bg-slate-100" />
      </div>
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          aria-hidden="true"
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="h-4 w-40 animate-pulse rounded-full bg-slate-200" />
              <div className="h-3 w-28 animate-pulse rounded-full bg-slate-100" />
            </div>
            <div className="h-4 w-20 animate-pulse rounded-full bg-slate-100" />
          </div>
          <div className="space-y-1.5">
            <div className="h-4 w-48 animate-pulse rounded-full bg-slate-100" />
            <div className="h-3 w-56 max-w-full animate-pulse rounded-full bg-slate-100" />
          </div>
          <div className="flex gap-2">
            <div className="h-6 w-24 animate-pulse rounded-full bg-slate-100" />
            <div className="h-6 w-28 animate-pulse rounded-full bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  )
}
