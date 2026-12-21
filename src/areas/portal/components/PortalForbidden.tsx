import { EmptyState } from '@/shared/ui/empty-state'

export function PortalForbidden({
  description = 'Your account does not have access to this section. Ask an owner if you need it.',
}: {
  description?: string
}) {
  return <EmptyState title="You don't have access to this page" description={description} />
}
