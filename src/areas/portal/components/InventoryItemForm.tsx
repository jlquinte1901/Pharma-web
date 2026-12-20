import { useState, type FormEvent } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { InventoryItem, InventoryItemPayload } from '@/areas/portal/model/inventory/types'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

function buildSchema(mode: 'create' | 'edit') {
  return z
    .object({
      local_name: z.string().trim().min(1, 'Item name is required.').max(200),
      sku: z.string().trim().max(64),
      unit: z.string().trim().min(1, 'Unit is required.').max(32),
      quantity: z
        .string()
        .trim()
        .refine((value) => /^\d+$/.test(value) && Number(value) <= 10_000_000, {
          message: 'Quantity must be a whole number from 0 to 10,000,000.',
        }),
      price: z
        .string()
        .trim()
        .refine((value) => value === '' || /^\d+(\.\d{1,2})?$/.test(value), {
          message: 'Enter a valid price with up to 2 decimals.',
        }),
      low_stock_threshold: z
        .string()
        .trim()
        .refine((value) => value === '' || /^\d+$/.test(value), {
          message: 'Threshold must be a whole number.',
        }),
      availability_mode: z.enum(['quantity', 'status_only']),
      manual_status: z.enum(['', 'in_stock', 'low', 'out_of_stock']),
    })
    .superRefine((data, ctx) => {
      if (mode === 'create' && data.quantity === '') {
        ctx.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: 'Quantity is required.',
        })
      }

      if (data.availability_mode === 'status_only' && data.manual_status === '') {
        ctx.addIssue({
          code: 'custom',
          path: ['manual_status'],
          message: 'Choose a manual availability status.',
        })
      }
    })
}

type InventoryFormValues = z.infer<ReturnType<typeof buildSchema>>

type InventoryItemFormProps = {
  mode: 'create' | 'edit'
  initial?: InventoryItem
  onSubmit: (payload: InventoryItemPayload) => Promise<void>
  isPending?: boolean
  submitLabel?: string
  medicineId?: string | null
  productId?: string | null
}

function nullable(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

export function InventoryItemForm({
  mode,
  initial,
  onSubmit,
  isPending = false,
  submitLabel,
  medicineId = null,
  productId = null,
}: InventoryItemFormProps) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({})

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<InventoryFormValues>({
    resolver: zodResolver(buildSchema(mode)) as Resolver<InventoryFormValues>,
    defaultValues: {
      local_name: initial?.local_name ?? '',
      sku: initial?.sku ?? '',
      unit: initial?.unit ?? 'tablet',
      quantity: mode === 'create' ? '0' : String(initial?.quantity ?? 0),
      price: initial?.price?.amount ?? '',
      low_stock_threshold:
        initial?.low_stock_threshold === null || initial?.low_stock_threshold === undefined
          ? ''
          : String(initial.low_stock_threshold),
      availability_mode: initial?.availability_mode ?? 'quantity',
      manual_status:
        initial?.availability_mode === 'status_only' &&
        (initial.availability === 'in_stock' ||
          initial.availability === 'low' ||
          initial.availability === 'out_of_stock')
          ? initial.availability
          : '',
    },
  })

  const availabilityMode = watch('availability_mode')

  async function submit(values: InventoryFormValues) {
    setServerError(null)
    setServerFieldErrors({})

    const payload: InventoryItemPayload =
      mode === 'create'
        ? {
            local_name: values.local_name.trim(),
            sku: nullable(values.sku),
            unit: values.unit.trim(),
            quantity: Number(values.quantity),
            price: nullable(values.price),
            low_stock_threshold:
              values.low_stock_threshold === '' ? null : Number(values.low_stock_threshold),
            availability_mode: values.availability_mode,
            manual_status:
              values.availability_mode === 'status_only' ? values.manual_status || null : null,
            medicine_id: medicineId,
            product_id: productId,
          }
        : {
            local_name: values.local_name.trim(),
            sku: nullable(values.sku),
            unit: values.unit.trim(),
            price: nullable(values.price),
            low_stock_threshold:
              values.low_stock_threshold === '' ? null : Number(values.low_stock_threshold),
            availability_mode: values.availability_mode,
            manual_status:
              values.availability_mode === 'status_only' ? values.manual_status || null : null,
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
    <form
      className="space-y-5 rounded-xl border bg-card p-4"
      onSubmit={handleFormSubmit}
      noValidate
    >
      {serverError ? (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="item-local-name">Item name</Label>
          <Input id="item-local-name" {...register('local_name')} />
          {errors.local_name ? (
            <p className="text-xs text-destructive">{errors.local_name.message}</p>
          ) : null}
          {serverFieldErrors.local_name ? (
            <p className="text-xs text-destructive">{serverFieldErrors.local_name}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="item-sku">SKU (optional)</Label>
          <Input id="item-sku" {...register('sku')} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="item-unit">Unit</Label>
          <Input id="item-unit" {...register('unit')} placeholder="tablet, capsule, box" />
          {errors.unit ? <p className="text-xs text-destructive">{errors.unit.message}</p> : null}
        </div>

        {mode === 'create' ? (
          <div className="space-y-1">
            <Label htmlFor="item-quantity">Initial quantity</Label>
            <Input id="item-quantity" inputMode="numeric" {...register('quantity')} />
            {errors.quantity ? (
              <p className="text-xs text-destructive">{errors.quantity.message}</p>
            ) : null}
          </div>
        ) : (
          <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground md:col-span-1">
            Stock is {initial?.quantity ?? 0} {initial?.unit}. Use stock adjustments (F4) to change
            quantity without losing the movement history.
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor="item-price">Price (optional)</Label>
          <Input id="item-price" inputMode="decimal" {...register('price')} placeholder="0.00" />
          {errors.price ? <p className="text-xs text-destructive">{errors.price.message}</p> : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="item-threshold">Low-stock threshold (optional)</Label>
          <Input id="item-threshold" inputMode="numeric" {...register('low_stock_threshold')} />
          {errors.low_stock_threshold ? (
            <p className="text-xs text-destructive">{errors.low_stock_threshold.message}</p>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label htmlFor="item-availability-mode">Availability mode</Label>
          <select
            id="item-availability-mode"
            className="h-8 w-full rounded-lg border bg-background px-2.5 text-sm"
            {...register('availability_mode')}
          >
            <option value="quantity">Track quantity</option>
            <option value="status_only">Manual status only</option>
          </select>
        </div>

        {availabilityMode === 'status_only' ? (
          <div className="space-y-1">
            <Label htmlFor="item-manual-status">Manual status</Label>
            <select
              id="item-manual-status"
              className="h-8 w-full rounded-lg border bg-background px-2.5 text-sm"
              {...register('manual_status')}
            >
              <option value="">Choose status</option>
              <option value="in_stock">In stock</option>
              <option value="low">Low stock</option>
              <option value="out_of_stock">Out of stock</option>
            </select>
            {errors.manual_status ? (
              <p className="text-xs text-destructive">{errors.manual_status.message}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending
            ? 'Saving…'
            : (submitLabel ?? (mode === 'create' ? 'Create item' : 'Save item'))}
        </Button>
      </div>
    </form>
  )
}
