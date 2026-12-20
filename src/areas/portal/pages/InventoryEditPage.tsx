import { Link, useParams } from 'react-router-dom'
import { useInventoryItem } from '@/areas/portal/api/inventoryQueries'
import { useUpdateInventoryItem } from '@/areas/portal/api/inventoryMutations'
import { CatalogMatchPanel } from '@/areas/portal/components/CatalogMatchPanel'
import { InventoryItemForm } from '@/areas/portal/components/InventoryItemForm'
import { PreviewAsCustomer } from '@/areas/portal/components/PreviewAsCustomer'
import { toApiError } from '@/shared/api/errors'
import { workspacePath } from '@/shared/lib/routes'
import { ErrorState } from '@/shared/ui/error-state'

export function InventoryEditPage() {
  const { organizationId = '', branchId = '', itemId = '' } = useParams()
  const item = useInventoryItem(organizationId, branchId, itemId)
  const updateItem = useUpdateInventoryItem(organizationId, branchId, itemId)
  const basePath = workspacePath(organizationId, branchId)

  if (item.isPending) {
    return <p className="text-sm text-muted-foreground">Loading item…</p>
  }

  if (item.isError) {
    const error = toApiError(item.error)

    return (
      <ErrorState
        message={error.message}
        requestId={error.requestId}
        onRetry={() => void item.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          className="text-sm text-muted-foreground underline underline-offset-4"
          to={`${basePath}/inventory`}
        >
          ← Back to inventory
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{item.data.local_name}</h1>
        <p className="text-sm text-muted-foreground">
          Update item details, review catalog suggestions, and check the customer view.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <InventoryItemForm
            mode="edit"
            initial={item.data}
            isPending={updateItem.isPending}
            onSubmit={async (payload) => {
              await updateItem.mutateAsync(payload)
            }}
          />

          <CatalogMatchPanel organizationId={organizationId} branchId={branchId} item={item.data} />
        </div>

        <PreviewAsCustomer item={item.data} />
      </div>
    </div>
  )
}
