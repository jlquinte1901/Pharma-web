import { useState, type FormEvent } from 'react'
import { api, ensureCsrfCookie } from '@/shared/api/client'
import { apiErrorMessage, toApiError } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'

type ReportReason = 'out_of_stock' | 'wrong_price' | 'wrong_info' | 'closed' | 'other'

const REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'out_of_stock', label: 'Reported out of stock' },
  { value: 'wrong_price', label: 'Wrong price' },
  { value: 'wrong_info', label: 'Wrong pharmacy or medicine info' },
  { value: 'closed', label: 'Pharmacy is closed' },
  { value: 'other', label: 'Something else' },
]

export function ReportInaccuracyDialog({
  open,
  onClose,
  publicListingId,
  branchName,
}: {
  open: boolean
  onClose: () => void
  publicListingId: string
  branchName: string
}) {
  const [reason, setReason] = useState<ReportReason>('out_of_stock')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  function close() {
    if (submitting) {
      return
    }
    onClose()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      await ensureCsrfCookie()
      const { error: apiError, response } = await api.POST('/v1/public/availability-reports', {
        body: {
          public_listing_id: publicListingId,
          reason,
          note: note.trim() || null,
        },
      })

      if (apiError) {
        throw toApiError(apiError, response)
      }

      setNotice('Thanks — this report was sent to the PharmaSpot team for review.')
      setNote('')
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not send the report. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent showCloseButton={!submitting} className="sm:max-w-md">
        <form className="space-y-4" onSubmit={(event) => void submit(event)} noValidate>
          <DialogHeader>
            <DialogTitle>Report inaccurate information</DialogTitle>
            <DialogDescription>
              Tell us what looks wrong at {branchName}. Reports are reviewed by admins; we never
              attach your precise location.
            </DialogDescription>
          </DialogHeader>

          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {notice ? (
            <DialogFooter>
              <Button type="button" onClick={onClose}>
                Close
              </Button>
            </DialogFooter>
          ) : (
            <>
              <div className="space-y-1">
                <Label htmlFor="report-reason">What is wrong?</Label>
                <select
                  id="report-reason"
                  className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
                  value={reason}
                  disabled={submitting}
                  onChange={(event) => setReason(event.target.value as ReportReason)}
                >
                  {REASONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="report-note">Note (optional)</Label>
                <textarea
                  id="report-note"
                  rows={3}
                  maxLength={500}
                  className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  placeholder="e.g. Called and they said it is out of stock"
                  value={note}
                  disabled={submitting}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" disabled={submitting} onClick={close}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Sending…' : 'Send report'}
                </Button>
              </DialogFooter>
            </>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
