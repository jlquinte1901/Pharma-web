import { Link, useNavigate, useParams } from 'react-router-dom'
import { useCreateInventoryItem } from '@/areas/portal/api/inventoryMutations'
import { InventoryItemForm } from '@/areas/portal/components/InventoryItemForm'
import { workspacePath } from '@/shared/lib/routes'

export function InventoryCreatePage() {
  const { organizationId = '', branchId = '' } = useParams()
  const createItem = useCreateInventoryItem(organizationId, branchId)
  const navigate = useNavigate()
  const basePath = workspacePath(organizationId, branchId)

  return (
    <div className="space-y-6">
      <div>
        <Link
          className="text-sm text-muted-foreground underline underline-offset-4"
          to={`${basePath}/inventory`}
        >
          ← Back to inventory
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Add inventory item</h1>
        <p className="text-sm text-muted-foreground">
          Save the item first, then match it to the catalog and publish it.
        </p>
      </div>

      <InventoryItemForm
        mode="create"
        isPending={createItem.isPending}
        onSubmit={async (payload) => {
          const item = await createItem.mutateAsync(payload)
          navigate(`${basePath}/inventory/${item.id}`, { replace: true })
        }}
      />
    </div>
  )
}
