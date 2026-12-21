import { useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { HoursEditor } from '@/areas/portal/components/HoursEditor'
import { LocationPicker, type LocationValue } from '@/areas/portal/components/LocationPicker'
import {
  defaultWeekHours,
  validateWeekHours,
  weekHoursFromApi,
  weekHoursToPayload,
  type WeekHours,
} from '@/areas/portal/model/branch/hours'
import type { Branch, BranchPayload } from '@/areas/portal/model/branch/types'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

const optionalText = (max: number) => z.string().trim().max(max)

const branchSchema = z.object({
  name: z.string().trim().min(1, 'Branch name is required.').max(200),
  address_line_1: z.string().trim().min(1, 'Address line 1 is required.').max(255),
  address_line_2: optionalText(255),
  barangay: optionalText(120),
  city_municipality: z.string().trim().min(1, 'City or municipality is required.').max(120),
  province: z.string().trim().min(1, 'Province is required.').max(120),
  postal_code: optionalText(16),
  phone: optionalText(32),
})

type BranchFormValues = z.infer<typeof branchSchema>

type BranchFormProps = {
  mode: 'create' | 'edit'
  initial?: Branch
  onSubmit: (payload: BranchPayload) => Promise<void>
  isPending?: boolean
  submitLabel?: string
}

function nullable(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

export function BranchForm({
  mode,
  initial,
  onSubmit,
  isPending = false,
  submitLabel,
}: BranchFormProps) {
  const [location, setLocation] = useState<LocationValue>({
    latitude: initial?.location?.lat ?? null,
    longitude: initial?.location?.lng ?? null,
    source: initial?.location_source ?? null,
  })
  const [hours, setHours] = useState<WeekHours>(
    initial ? weekHoursFromApi(initial.hours) : defaultWeekHours(),
  )
  const [hoursErrors, setHoursErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({})
  const [locationError, setLocationError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BranchFormValues>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      name: initial?.name ?? '',
      address_line_1: initial?.address.line_1 ?? '',
      address_line_2: initial?.address.line_2 ?? '',
      barangay: initial?.address.barangay ?? '',
      city_municipality: initial?.address.city_municipality ?? 'Butuan City',
      province: initial?.address.province ?? 'Agusan del Norte',
      postal_code: initial?.address.postal_code ?? '8600',
      phone: initial?.phone ?? '',
    },
  })

  async function submit(values: BranchFormValues) {
    setServerError(null)
    setServerFieldErrors({})

    const nextHoursErrors = validateWeekHours(hours)
    setHoursErrors(nextHoursErrors)

    const nextLocationError =
      location.latitude === null || location.longitude === null
        ? 'Set a branch location using search, device location, map pin, or coordinates.'
        : null
    setLocationError(nextLocationError)

    if (Object.keys(nextHoursErrors).length > 0 || nextLocationError) {
      return
    }

    const payload: BranchPayload = {
      name: values.name.trim(),
      address_line_1: values.address_line_1.trim(),
      address_line_2: nullable(values.address_line_2),
      barangay: nullable(values.barangay),
      city_municipality: values.city_municipality.trim(),
      province: values.province.trim(),
      postal_code: nullable(values.postal_code),
      country: 'PH',
      phone: nullable(values.phone),
      latitude: location.latitude as number,
      longitude: location.longitude as number,
      location_source: location.source ?? 'pin_adjusted',
      hours: weekHoursToPayload(hours),
    }

    try {
      await onSubmit(payload)
    } catch (caught) {
      setServerError(apiErrorMessage(caught))
      setServerFieldErrors(apiFieldErrors(caught))
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    void handleSubmit(submit)(event)
  }

  return (
    <form className="space-y-6" onSubmit={handleFormSubmit} noValidate>
      {serverError ? (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <section className="grid gap-4 rounded-lg border p-4 md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="branch-name">Branch name</Label>
          <Input id="branch-name" {...register('name')} />
          {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
          {serverFieldErrors.name ? (
            <p className="text-xs text-destructive">{serverFieldErrors.name}</p>
          ) : null}
        </div>

        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="branch-address-1">Address line 1</Label>
          <Input id="branch-address-1" {...register('address_line_1')} />
          {errors.address_line_1 ? (
            <p className="text-xs text-destructive">{errors.address_line_1.message}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-address-2">Address line 2 (optional)</Label>
          <Input id="branch-address-2" {...register('address_line_2')} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-barangay">Barangay (optional)</Label>
          <Input id="branch-barangay" {...register('barangay')} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-city">City / municipality</Label>
          <Input id="branch-city" {...register('city_municipality')} />
          {errors.city_municipality ? (
            <p className="text-xs text-destructive">{errors.city_municipality.message}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-province">Province</Label>
          <Input id="branch-province" {...register('province')} />
          {errors.province ? (
            <p className="text-xs text-destructive">{errors.province.message}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-postal">Postal code (optional)</Label>
          <Input id="branch-postal" {...register('postal_code')} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="branch-phone">Phone (optional)</Label>
          <Input id="branch-phone" {...register('phone')} />
        </div>
      </section>

      <LocationPicker
        value={location}
        onChange={(next) => {
          setLocation(next)
          setLocationError(null)
        }}
        verificationStatus={initial?.verification_status ?? 'declared'}
        disabled={isPending}
      />
      {locationError ? <p className="text-xs text-destructive">{locationError}</p> : null}

      <section className="space-y-3 rounded-lg border p-4">
        <div>
          <p className="text-sm font-medium">Branch hours</p>
          <p className="text-xs text-muted-foreground">
            Add split shifts when the branch closes for a break.
          </p>
        </div>
        <HoursEditor
          value={hours}
          onChange={(next) => {
            setHours(next)
            setHoursErrors({})
          }}
          errors={hoursErrors}
          disabled={isPending}
        />
      </section>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending
            ? 'Saving…'
            : (submitLabel ?? (mode === 'create' ? 'Create branch' : 'Save branch'))}
        </Button>
      </div>
    </form>
  )
}
