import { useEffect, useState, type FormEvent } from 'react'
import { useAdminUpdateSettings, usePlatformSettings } from '@/areas/admin/api/adminApi'
import { apiErrorMessage, apiFieldErrors, toApiError } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

export function AdminSettingsPage() {
  const settings = usePlatformSettings()
  const update = useAdminUpdateSettings()
  const [freshHours, setFreshHours] = useState('')
  const [unknownHours, setUnknownHours] = useState('')
  const [radiusOptions, setRadiusOptions] = useState('')
  const [maxKm, setMaxKm] = useState('')
  const [disclaimer, setDisclaimer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!settings.data) {
      return
    }
    setFreshHours(String(settings.data.freshness.fresh_hours))
    setUnknownHours(String(settings.data.freshness.unknown_after_hours))
    setRadiusOptions(settings.data.radius.options.join(', '))
    setMaxKm(String(settings.data.radius.max_km))
    setDisclaimer(settings.data.disclaimer)
  }, [settings.data])

  if (settings.isPending) {
    return <p className="text-sm text-muted-foreground">Loading platform settings…</p>
  }

  if (settings.isError && !settings.data) {
    const apiError = toApiError(settings.error)
    return (
      <ErrorState
        title="We could not load platform settings"
        message={apiError.message}
        requestId={apiError.requestId}
        onRetry={() => void settings.refetch()}
      />
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setFieldErrors({})
    setNotice(null)

    const fresh = Number(freshHours)
    const unknown = Number(unknownHours)
    const max = Number(maxKm)
    const options = radiusOptions
      .split(',')
      .map((part) => Number(part.trim()))
      .filter((value) => Number.isFinite(value))

    if (!Number.isInteger(fresh) || fresh < 1 || !Number.isInteger(unknown) || unknown < 1) {
      setError('Freshness thresholds must be whole numbers of hours.')
      return
    }
    if (fresh >= unknown) {
      setError('Fresh hours must be less than unknown-after hours (fresh < unknown).')
      return
    }
    if (
      !Number.isFinite(max) ||
      max < 1 ||
      options.length === 0 ||
      options.some((v) => v < 0.5 || v > max)
    ) {
      setError('Radius options must be numbers between 0.5 and the maximum radius.')
      return
    }
    if (disclaimer.trim() === '') {
      setError('Disclaimer text is required.')
      return
    }

    try {
      const saved = await update.mutateAsync({
        freshness: { fresh_hours: fresh, unknown_after_hours: unknown },
        radius: { options, max_km: max },
        disclaimer: disclaimer.trim(),
      })
      setNotice(
        `Settings saved. Customers now see fresh for ${saved.freshness.fresh_hours}h and unknown after ${saved.freshness.unknown_after_hours}h.`,
      )
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not save platform settings.'))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Platform settings</h1>
        <p className="text-sm text-muted-foreground">
          Freshness thresholds, search radius options, and the public disclaimer. Changes apply to
          customer search immediately.
        </p>
      </div>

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

      <form
        className="space-y-4 rounded-xl border bg-card p-4"
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="settings-fresh">Fresh for (hours)</Label>
            <Input
              id="settings-fresh"
              inputMode="numeric"
              value={freshHours}
              onChange={(event) => setFreshHours(event.target.value)}
            />
            {fieldErrors['freshness.fresh_hours'] ? (
              <p className="text-xs text-destructive">{fieldErrors['freshness.fresh_hours']}</p>
            ) : null}
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-unknown">Unknown after (hours)</Label>
            <Input
              id="settings-unknown"
              inputMode="numeric"
              value={unknownHours}
              onChange={(event) => setUnknownHours(event.target.value)}
            />
            {fieldErrors['freshness.unknown_after_hours'] ? (
              <p className="text-xs text-destructive">
                {fieldErrors['freshness.unknown_after_hours']}
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">Must be greater than “Fresh for”.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-radius">Radius options (km, comma-separated)</Label>
            <Input
              id="settings-radius"
              value={radiusOptions}
              onChange={(event) => setRadiusOptions(event.target.value)}
              placeholder="2, 5, 10"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="settings-max">Maximum radius (km)</Label>
            <Input
              id="settings-max"
              inputMode="numeric"
              value={maxKm}
              onChange={(event) => setMaxKm(event.target.value)}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="settings-disclaimer">Public disclaimer</Label>
            <textarea
              id="settings-disclaimer"
              rows={3}
              maxLength={1000}
              className="w-full rounded-lg border bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={disclaimer}
              onChange={(event) => setDisclaimer(event.target.value)}
            />
            {fieldErrors.disclaimer ? (
              <p className="text-xs text-destructive">{fieldErrors.disclaimer}</p>
            ) : null}
          </div>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={update.isPending}>
            {update.isPending ? 'Saving…' : 'Save settings'}
          </Button>
        </div>
      </form>
    </div>
  )
}
