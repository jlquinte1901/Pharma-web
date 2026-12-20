import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Search } from 'lucide-react'
import { useBulkPublish, useCreateInventoryItem } from '@/areas/portal/api/inventoryMutations'
import { useCatalogMedicines } from '@/areas/portal/api/inventoryQueries'
import { useCreateBranch } from '@/areas/portal/api/branchMutations'
import { useOrganization, useUpdateOrganization } from '@/areas/portal/api/useOrganization'
import { BranchForm } from '@/areas/portal/components/BranchForm'
import { InventoryItemForm } from '@/areas/portal/components/InventoryItemForm'
import type { Branch } from '@/areas/portal/model/branch/types'
import type { CatalogMedicine, InventoryItem } from '@/areas/portal/model/inventory/types'
import { useMe } from '@/shared/domain/session/api/sessionQueries'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { organizationPath, routes, workspacePath } from '@/shared/lib/routes'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

const organizationSchema = z.object({
  name: z.string().trim().min(1, 'Organization name is required.').max(200),
  declared_business_name: z.string().trim().max(255),
  declared_address: z.string().trim().max(255),
  declared_phone: z.string().trim().max(32),
  declared_email: z
    .string()
    .trim()
    .max(255)
    .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
      message: 'Enter a valid email address.',
    }),
})

type OrganizationFormValues = z.infer<typeof organizationSchema>

const STEPS = ['Organization', 'First branch', 'First item', 'Done'] as const

function nullable(value: string): string | null {
  const trimmed = value.trim()

  return trimmed === '' ? null : trimmed
}

type FirstItemResult = {
  item: InventoryItem
  published: boolean
  medicineLabel: string | null
  publishMessage: string | null
}

function OnboardingFirstItemStep({
  organizationId,
  branch,
  onBack,
  onDone,
}: {
  organizationId: string
  branch: Branch
  onBack: () => void
  onDone: (result: FirstItemResult) => void
}) {
  const [serverError, setServerError] = useState<string | null>(null)
  const [catalogQuery, setCatalogQuery] = useState('')
  const [selectedMedicine, setSelectedMedicine] = useState<CatalogMedicine | null>(null)
  const catalog = useCatalogMedicines(organizationId, catalogQuery)
  const createItem = useCreateInventoryItem(organizationId, branch.id)
  const bulkPublish = useBulkPublish(organizationId, branch.id)

  async function saveItem(payload: Parameters<typeof createItem.mutateAsync>[0]) {
    setServerError(null)

    try {
      const created = await createItem.mutateAsync({
        ...payload,
        medicine_id: selectedMedicine?.id ?? null,
        product_id: null,
      })

      let published = false
      let publishMessage: string | null = null

      if (selectedMedicine) {
        try {
          await bulkPublish.mutateAsync({ itemIds: [created.id], published: true })
          published = true
        } catch (caught) {
          publishMessage = apiErrorMessage(caught)
        }
      } else {
        publishMessage =
          'Saved without a catalog match. Match the item before publishing it publicly.'
      }

      onDone({
        item: created,
        published,
        medicineLabel: selectedMedicine?.label ?? null,
        publishMessage,
      })
    } catch (caught) {
      setServerError(apiErrorMessage(caught))
      throw caught
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>First inventory item</CardTitle>
        <CardDescription>
          Add an item for {branch.name}. Pick a catalog match so it can be published.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium">Catalog match (optional now)</p>
            <p className="text-xs text-muted-foreground">
              Search the shared catalog and confirm the medicine before saving. You can also match
              later from the item page.
            </p>
          </div>
          <div className="flex gap-2">
            <Input
              aria-label="Search catalog medicines"
              placeholder="e.g. Paracetamol"
              value={catalogQuery}
              onChange={(event) => setCatalogQuery(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void catalog.refetch()}
              disabled={catalogQuery.trim().length < 2 || catalog.isFetching}
            >
              <Search aria-hidden="true" />
              Search
            </Button>
          </div>

          {selectedMedicine ? (
            <div className="flex items-center justify-between gap-2 rounded-md bg-primary/5 px-3 py-2 text-sm">
              <span>
                Selected: <strong>{selectedMedicine.label}</strong>
              </span>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSelectedMedicine(null)}
              >
                Clear
              </Button>
            </div>
          ) : null}

          {catalog.data?.data.length ? (
            <div className="space-y-2">
              {catalog.data.data.map((medicine) => (
                <div
                  key={medicine.id}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium">{medicine.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {medicine.generic_name} · {medicine.strength || 'strength not listed'} ·{' '}
                      {medicine.dosage_form}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={selectedMedicine?.id === medicine.id ? 'outline' : 'secondary'}
                    onClick={() => setSelectedMedicine(medicine)}
                  >
                    {selectedMedicine?.id === medicine.id ? 'Selected' : 'Select'}
                  </Button>
                </div>
              ))}
            </div>
          ) : catalogQuery.length >= 2 && catalog.isSuccess ? (
            <p className="text-xs text-muted-foreground">No catalog matches found.</p>
          ) : null}
        </div>

        <InventoryItemForm
          mode="create"
          isPending={createItem.isPending || bulkPublish.isPending}
          submitLabel="Save first item"
          medicineId={selectedMedicine?.id ?? null}
          onSubmit={saveItem}
        />
        {serverError ? <p className="text-sm text-destructive">{serverError}</p> : null}
        <Button type="button" variant="ghost" onClick={onBack}>
          Back
        </Button>
      </CardContent>
    </Card>
  )
}

export function OnboardingWizardPage() {
  const { organizationId: routeOrganizationId } = useParams()
  const [searchParams] = useSearchParams()
  const me = useMe()
  const organizationId =
    routeOrganizationId ??
    searchParams.get('organization') ??
    me.data?.memberships[0]?.organization.id ??
    ''

  const membership = me.data?.memberships.find((item) => item.organization.id === organizationId)
  const organization = useOrganization(organizationId || undefined)
  const updateOrganization = useUpdateOrganization(organizationId)
  const createBranch = useCreateBranch(organizationId)

  const [step, setStep] = useState(1)
  const [serverError, setServerError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [branch, setBranch] = useState<Branch | null>(null)
  const [result, setResult] = useState<FirstItemResult | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: '',
      declared_business_name: '',
      declared_address: '',
      declared_phone: '',
      declared_email: '',
    },
  })

  useEffect(() => {
    if (organization.data) {
      reset({
        name: organization.data.name,
        declared_business_name: organization.data.declared_business_name ?? '',
        declared_address: organization.data.declared_address ?? '',
        declared_phone: organization.data.declared_phone ?? '',
        declared_email: organization.data.declared_email ?? '',
      })
    }
  }, [organization.data, reset])

  if (!me.data || !membership) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <Card>
          <CardHeader>
            <CardTitle>No organization found</CardTitle>
            <CardDescription>
              Your account does not belong to a pharmacy organization.
            </CardDescription>
          </CardHeader>
        </Card>
      </main>
    )
  }

  if (membership.role !== 'owner') {
    return <Navigate to={routes.forbidden} replace />
  }

  async function submitOrganization(values: OrganizationFormValues) {
    setServerError(null)
    setFieldErrors({})

    try {
      await updateOrganization.mutateAsync({
        name: values.name.trim(),
        declared_business_name: nullable(values.declared_business_name),
        declared_address: nullable(values.declared_address),
        declared_phone: nullable(values.declared_phone),
        declared_email: nullable(values.declared_email),
      })
      setStep(2)
    } catch (caught) {
      setServerError(apiErrorMessage(caught))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  function onOrganizationSubmit(event: FormEvent<HTMLFormElement>) {
    void handleSubmit(submitOrganization)(event)
  }

  const organizationName = organization.data?.name ?? membership.organization.name

  return (
    <main className="min-h-svh bg-muted/20">
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <div>
          <Link
            className="text-xs text-muted-foreground underline underline-offset-4"
            to={routes.portal}
          >
            ← Back to portal
          </Link>
          <h1 className="mt-2 text-2xl font-semibold">Set up {organizationName}</h1>
          <p className="text-sm text-muted-foreground">
            Add your business details, first branch with a map pin, and first inventory item.
          </p>
        </div>

        <ol className="grid gap-2 sm:grid-cols-4" aria-label="Onboarding progress">
          {STEPS.map((label, index) => {
            const number = index + 1
            const active = step === number
            const complete = step > number

            return (
              <li
                key={label}
                aria-current={active ? 'step' : undefined}
                className={
                  active
                    ? 'rounded-lg border border-primary bg-primary/5 px-3 py-2 text-sm font-medium text-primary'
                    : complete
                      ? 'flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-sm text-status-in-stock'
                      : 'rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground'
                }
              >
                {complete ? <CheckCircle2 aria-hidden="true" className="inline size-4" /> : null}
                {number}. {label}
              </li>
            )
          })}
        </ol>

        {step === 1 ? (
          <Card>
            <CardHeader>
              <CardTitle>Organization details</CardTitle>
              <CardDescription>
                These are declared details until reviewed by an admin.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {organization.isPending ? (
                <p className="text-sm text-muted-foreground">Loading organization…</p>
              ) : (
                <form className="space-y-4" onSubmit={onOrganizationSubmit} noValidate>
                  {serverError ? (
                    <Alert variant="destructive">
                      <AlertDescription>{serverError}</AlertDescription>
                    </Alert>
                  ) : null}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="onboarding-org-name">Organization name</Label>
                      <Input id="onboarding-org-name" {...register('name')} />
                      {errors.name ? (
                        <p className="text-xs text-destructive">{errors.name.message}</p>
                      ) : null}
                      {fieldErrors.name ? (
                        <p className="text-xs text-destructive">{fieldErrors.name}</p>
                      ) : null}
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="onboarding-business-name">Registered business name</Label>
                      <Input
                        id="onboarding-business-name"
                        {...register('declared_business_name')}
                      />
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <Label htmlFor="onboarding-address">Business address</Label>
                      <Input id="onboarding-address" {...register('declared_address')} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="onboarding-phone">Business phone</Label>
                      <Input id="onboarding-phone" {...register('declared_phone')} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="onboarding-email">Business email</Label>
                      <Input id="onboarding-email" type="email" {...register('declared_email')} />
                      {errors.declared_email ? (
                        <p className="text-xs text-destructive">{errors.declared_email.message}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" disabled={updateOrganization.isPending}>
                      {updateOrganization.isPending ? 'Saving…' : 'Continue to branch'}
                    </Button>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        ) : null}

        {step === 2 ? (
          <Card>
            <CardHeader>
              <CardTitle>First branch</CardTitle>
              <CardDescription>
                Search an address, drag the pin, or enter coordinates, then set opening hours.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <BranchForm
                mode="create"
                isPending={createBranch.isPending}
                submitLabel="Save branch & continue"
                onSubmit={async (payload) => {
                  const created = await createBranch.mutateAsync(payload)
                  setBranch(created)
                  setStep(3)
                }}
              />
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                Back
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {step === 3 && branch ? (
          <OnboardingFirstItemStep
            organizationId={organizationId}
            branch={branch}
            onBack={() => setStep(2)}
            onDone={(firstItemResult) => {
              setResult(firstItemResult)
              setStep(4)
            }}
          />
        ) : null}

        {step === 4 && branch && result ? (
          <Card>
            <CardHeader>
              <CardTitle>Setup complete</CardTitle>
              <CardDescription>
                {branch.name} is ready for inventory in {organizationName}.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border p-4 text-sm">
                <p>
                  <span className="text-muted-foreground">Branch:</span> {branch.name}
                </p>
                <p>
                  <span className="text-muted-foreground">Item:</span> {result.item.local_name}
                </p>
                <p>
                  <span className="text-muted-foreground">Catalog match:</span>{' '}
                  {result.medicineLabel ?? 'Not matched'}
                </p>
                <p>
                  <span className="text-muted-foreground">Published:</span>{' '}
                  {result.published ? 'Yes' : 'No'}
                </p>
              </div>

              {!result.published ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {result.publishMessage ??
                      'This item is not published yet. Open the item page to match and publish it.'}
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert>
                  <AlertDescription>
                    The matched item is published and available to nearby customer searches.
                  </AlertDescription>
                </Alert>
              )}

              <div className="flex flex-wrap gap-2">
                <Link className={buttonVariants()} to={workspacePath(organizationId, branch.id)}>
                  Open branch workspace
                </Link>
                <Link
                  className={buttonVariants({ variant: 'outline' })}
                  to={`${workspacePath(organizationId, branch.id)}/inventory`}
                >
                  Go to inventory
                </Link>
                <Link
                  className={buttonVariants({ variant: 'ghost' })}
                  to={`${organizationPath(organizationId)}/branches`}
                >
                  Branch list
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </main>
  )
}
