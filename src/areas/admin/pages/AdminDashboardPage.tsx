import { Link } from 'react-router-dom'
import { useAdminDataQuality, useAdminSummary } from '@/areas/admin/api/adminApi'
import { formatAdminDate } from '@/areas/admin/model/types'
import { toApiError } from '@/shared/api/errors'
import { buttonVariants } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { ErrorState } from '@/shared/ui/error-state'

export function AdminDashboardPage() {
  const summary = useAdminSummary()
  const quality = useAdminDataQuality()

  if (summary.isPending) {
    return <p className="text-sm text-muted-foreground">Loading platform overview…</p>
  }

  if (summary.isError) {
    const error = toApiError(summary.error)

    return (
      <ErrorState
        title="We could not load the platform overview"
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void summary.refetch()}
      />
    )
  }

  const data = summary.data

  if (!data) {
    return null
  }

  const cards: Array<{ label: string; value: number; hint?: string }> = [
    {
      label: 'Organizations',
      value: data.organizations.total,
      hint: `${data.organizations.active} active · ${data.organizations.pending} pending · ${data.organizations.suspended} suspended`,
    },
    {
      label: 'Branches',
      value: data.branches.total,
      hint: `${data.branches.unverified} location unverified`,
    },
    { label: 'Users', value: data.users, hint: `${data.memberships} pharmacy memberships` },
    {
      label: 'Medicines',
      value: data.catalog.medicines,
      hint: `${data.catalog.products} products`,
    },
    {
      label: 'Published items',
      value: data.inventory.published_items,
      hint: `${data.inventory.items} total · ${data.inventory.unmatched_items} unmatched`,
    },
    {
      label: 'Searches today',
      value: data.discovery.searches_today,
      hint: `${data.discovery.searches_last_7_days} in last 7 days`,
    },
    {
      label: 'Imports completed',
      value: data.imports.completed,
      hint: `${data.imports.failed} failed`,
    },
    {
      label: 'Pending suggestions',
      value: data.catalog.pending_suggestions,
      hint: `${data.catalog.pending_aliases} aliases awaiting review`,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Platform overview</h1>
          <p className="text-sm text-muted-foreground">
            Generated {formatAdminDate(data.generated_at)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            to="/admin/organizations"
          >
            Organizations
          </Link>
          <Link
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            to="/admin/suggestions"
          >
            Suggestion queue
          </Link>
          <Link className={buttonVariants({ variant: 'outline', size: 'sm' })} to="/admin/settings">
            Platform settings
          </Link>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border bg-card p-4">
            <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
              {card.label}
            </dt>
            <dd className="mt-1 text-2xl font-semibold">{card.value}</dd>
            {card.hint ? (
              <p className="mt-1 text-[11px] text-muted-foreground">{card.hint}</p>
            ) : null}
          </div>
        ))}
      </dl>

      <Card>
        <CardHeader>
          <CardTitle>Data quality tasks</CardTitle>
          <CardDescription>Items that need an admin decision or cleanup.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {quality.isPending ? (
            <p className="text-sm text-muted-foreground">Loading data quality…</p>
          ) : quality.isError ? (
            <p className="text-sm text-destructive">
              {toApiError(quality.error).message}{' '}
              <button type="button" className="underline" onClick={() => void quality.refetch()}>
                Try again
              </button>
            </p>
          ) : quality.data ? (
            <>
              <ul className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <li className="rounded-lg border px-3 py-2">
                  Pending organizations: <strong>{quality.data.pending_organizations}</strong>
                </li>
                <li className="rounded-lg border px-3 py-2">
                  Unverified branch locations: <strong>{quality.data.unverified_branches}</strong>
                </li>
                <li className="rounded-lg border px-3 py-2">
                  Pending aliases: <strong>{quality.data.pending_aliases}</strong>
                </li>
                <li className="rounded-lg border px-3 py-2">
                  Pending catalog suggestions:{' '}
                  <strong>{quality.data.pending_catalog_suggestions}</strong>
                </li>
                <li className="rounded-lg border px-3 py-2">
                  Unmatched inventory items:{' '}
                  <strong>{quality.data.unmatched_inventory_items}</strong>
                </li>
                <li className="rounded-lg border px-3 py-2">
                  Duplicate inventory groups:{' '}
                  <strong>{quality.data.duplicate_inventory_groups}</strong>
                </li>
              </ul>
              <Link
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
                to="/admin/reports"
              >
                Open reports and duplicates
              </Link>
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
