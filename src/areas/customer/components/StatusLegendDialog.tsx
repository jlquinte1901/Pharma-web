import { StatusLegend } from '@/areas/customer/components/StatusLegend'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog'

export default function StatusLegendDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl p-4">
        <DialogTitle className="sr-only">Availability labels</DialogTitle>
        <DialogDescription className="sr-only">
          How to read pharmacy-reported availability and freshness.
        </DialogDescription>
        <StatusLegend />
      </DialogContent>
    </Dialog>
  )
}
