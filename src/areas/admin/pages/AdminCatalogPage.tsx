import { useState, type FormEvent } from 'react'
import {
  useAdminAliases,
  useAdminCreateMedicine,
  useAdminCreateProduct,
  useAdminMedicines,
  useAdminProducts,
  useAdminReviewAlias,
  useAdminUpdateMedicine,
  useAdminUpdateProduct,
} from '@/areas/admin/api/adminApi'
import { AdminPagination } from '@/areas/admin/components/AdminPagination'
import type { AdminAlias, AdminMedicine, AdminProduct } from '@/areas/admin/model/types'
import { apiErrorMessage, apiFieldErrors, toApiError } from '@/shared/api/errors'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { DataTable, type DataTableColumn } from '@/shared/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { EmptyState } from '@/shared/ui/empty-state'
import { ErrorState } from '@/shared/ui/error-state'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type Tab = 'medicines' | 'products' | 'aliases'
const PAGE_SIZE = 10
const SELECT_CLASS = 'h-9 w-full rounded-lg border bg-background px-2.5 text-sm'

export function AdminCatalogPage() {
  const [tab, setTab] = useState<Tab>('medicines')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Shared search/status filters per tab.
  const [medicineSearch, setMedicineSearch] = useState('')
  const [medicineSearchInput, setMedicineSearchInput] = useState('')
  const [medicineStatus, setMedicineStatus] = useState('')
  const [medicinePage, setMedicinePage] = useState(1)
  const [productSearch, setProductSearch] = useState('')
  const [productStatusFilter, setProductStatusFilter] = useState('')
  const [productPage, setProductPage] = useState(1)
  const [aliasSearch, setAliasSearch] = useState('')
  const [aliasStatus, setAliasStatus] = useState('pending')
  const [aliasPage, setAliasPage] = useState(1)

  const medicines = useAdminMedicines(
    {
      search: medicineSearch || undefined,
      status: medicineStatus || undefined,
      page: medicinePage,
      per_page: PAGE_SIZE,
    },
    tab === 'medicines',
  )
  const products = useAdminProducts(
    {
      search: productSearch || undefined,
      status: productStatusFilter || undefined,
      page: productPage,
      per_page: PAGE_SIZE,
    },
    tab === 'products',
  )
  const aliases = useAdminAliases(
    {
      search: aliasSearch || undefined,
      status: aliasStatus || undefined,
      page: aliasPage,
      per_page: PAGE_SIZE,
    },
    tab === 'aliases',
  )

  const createMedicine = useAdminCreateMedicine()
  const updateMedicine = useAdminUpdateMedicine()
  const createProduct = useAdminCreateProduct()
  const updateProduct = useAdminUpdateProduct()
  const reviewAlias = useAdminReviewAlias()

  // Create medicine dialog state.
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newForm, setNewForm] = useState('tablet')
  const [newIngredient, setNewIngredient] = useState('')
  const [newValue, setNewValue] = useState('')
  const [newUnit, setNewUnit] = useState('mg')
  const [newRx, setNewRx] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [dialogFields, setDialogFields] = useState<Record<string, string>>({})

  // Edit medicine dialog state.
  const [editingMedicine, setEditingMedicine] = useState<AdminMedicine | null>(null)
  const [editName, setEditName] = useState('')
  const [editForm, setEditForm] = useState('tablet')
  const [editRx, setEditRx] = useState(false)
  const [editStatus, setEditStatus] = useState<'active' | 'deprecated'>('active')

  // Product dialog state (create under a medicine, or edit existing).
  const [productMedicine, setProductMedicine] = useState<AdminMedicine | null>(null)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [brand, setBrand] = useState('')
  const [manufacturer, setManufacturer] = useState('')
  const [packSize, setPackSize] = useState('')
  const [packUnit, setPackUnit] = useState('')
  const [barcode, setBarcode] = useState('')
  const [productStatus, setProductStatus] = useState<'active' | 'deprecated'>('active')

  function clearDialogState() {
    setDialogError(null)
    setDialogFields({})
  }

  function submitMedicineSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMedicineSearch(medicineSearchInput.trim())
    setMedicinePage(1)
  }

  async function submitCreateMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearDialogState()
    const value = Number(newValue)

    if (
      newName.trim() === '' ||
      newIngredient.trim() === '' ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      setDialogError('Enter a medicine name and an ingredient with a positive strength value.')
      return
    }

    try {
      const created = await createMedicine.mutateAsync({
        generic_name: newName.trim(),
        dosage_form: newForm.trim(),
        ingredients: [{ name: newIngredient.trim(), value, unit: newUnit.trim() }],
        is_prescription_only: newRx,
        status: 'active',
      })
      setCreateOpen(false)
      setNewName('')
      setNewIngredient('')
      setNewValue('')
      setNewRx(false)
      setNotice(`Created ${created.label}.`)
    } catch (caught) {
      setDialogError(apiErrorMessage(caught, 'Could not create the medicine.'))
      setDialogFields(apiFieldErrors(caught))
    }
  }

  function openEditMedicine(medicine: AdminMedicine) {
    setEditingMedicine(medicine)
    setEditName(medicine.generic_name)
    setEditForm(medicine.dosage_form)
    setEditRx(Boolean(medicine.is_prescription_only))
    setEditStatus(medicine.status)
    clearDialogState()
  }

  async function submitEditMedicine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingMedicine) {
      return
    }
    clearDialogState()
    try {
      await updateMedicine.mutateAsync({
        id: editingMedicine.id,
        body: {
          generic_name: editName.trim(),
          dosage_form: editForm.trim(),
          is_prescription_only: editRx,
          status: editStatus,
        },
      })
      setNotice(`Updated ${editName.trim()}.`)
      setEditingMedicine(null)
    } catch (caught) {
      setDialogError(apiErrorMessage(caught, 'Could not update the medicine.'))
    }
  }

  function openCreateProduct(medicine: AdminMedicine) {
    setProductMedicine(medicine)
    setEditingProduct(null)
    setBrand('')
    setManufacturer('')
    setPackSize('')
    setPackUnit('')
    setBarcode('')
    setProductStatus('active')
    clearDialogState()
  }

  function openEditProduct(product: AdminProduct) {
    setEditingProduct(product)
    setProductMedicine(null)
    setBrand(product.brand_name)
    setManufacturer(product.manufacturer ?? '')
    setPackSize(product.pack_size === null ? '' : String(product.pack_size))
    setPackUnit(product.pack_unit ?? '')
    setBarcode(product.barcode ?? '')
    setProductStatus(product.status)
    clearDialogState()
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearDialogState()

    if (brand.trim() === '') {
      setDialogError('Brand name is required.')
      return
    }

    const body: {
      brand_name: string
      manufacturer: string | null
      pack_size: number | null
      pack_unit: string | null
      barcode: string | null
      status: 'active' | 'deprecated'
    } = {
      brand_name: brand.trim(),
      manufacturer: manufacturer.trim() || null,
      pack_size: packSize.trim() === '' ? null : Number(packSize),
      pack_unit: packUnit.trim() || null,
      barcode: barcode.trim() || null,
      status: productStatus,
    }

    try {
      if (editingProduct) {
        await updateProduct.mutateAsync({ id: editingProduct.id, body })
        setNotice(`Updated product ${body.brand_name}.`)
        setEditingProduct(null)
      } else if (productMedicine) {
        await createProduct.mutateAsync({ medicineId: productMedicine.id, body })
        setNotice(`Added product ${body.brand_name} to ${productMedicine.label}.`)
        setProductMedicine(null)
      }
    } catch (caught) {
      setDialogError(apiErrorMessage(caught, 'Could not save the product.'))
      setDialogFields(apiFieldErrors(caught))
    }
  }

  async function review(alias: AdminAlias, status: 'approved' | 'rejected') {
    setError(null)
    setNotice(null)
    try {
      await reviewAlias.mutateAsync({ id: alias.id, status })
      setNotice(`Alias “${alias.alias}” ${status}.`)
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not review the alias.'))
    }
  }

  const medicineColumns: Array<DataTableColumn<AdminMedicine>> = [
    {
      key: 'medicine',
      header: 'Medicine',
      cell: (medicine) => (
        <div>
          <p className="font-medium">{medicine.label}</p>
          <p className="text-xs text-muted-foreground">
            {medicine.generic_name} · {medicine.dosage_form} ·{' '}
            {medicine.ingredients.map((item) => `${item.name} ${item.strength}`).join(', ')}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (medicine) => (
        <div className="space-y-1 text-xs">
          <span
            className={
              medicine.status === 'active'
                ? 'font-medium text-status-in-stock'
                : 'font-medium text-muted-foreground'
            }
          >
            {medicine.status}
          </span>
          {medicine.is_prescription_only ? (
            <p className="text-status-low">Prescription only</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'products',
      header: 'Products / aliases',
      cell: (medicine) => (
        <span className="text-xs">
          {medicine.products.length} products · {medicine.aliases.length} aliases
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (medicine) => (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => openEditMedicine(medicine)}
          >
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => openCreateProduct(medicine)}
          >
            Add product
          </Button>
        </div>
      ),
    },
  ]

  const productColumns: Array<DataTableColumn<AdminProduct>> = [
    {
      key: 'product',
      header: 'Product',
      cell: (product) => (
        <div>
          <p className="font-medium">{product.brand_name}</p>
          <p className="text-xs text-muted-foreground">
            {product.manufacturer ?? 'No manufacturer'} · {product.pack_label || 'No pack size'} ·{' '}
            {product.barcode ?? 'No barcode'}
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Medicine: {product.medicine_id}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (product) => <span className="text-xs capitalize">{product.status}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (product) => (
        <Button type="button" size="sm" variant="outline" onClick={() => openEditProduct(product)}>
          Edit
        </Button>
      ),
    },
  ]

  const aliasColumns: Array<DataTableColumn<AdminAlias>> = [
    {
      key: 'alias',
      header: 'Alias',
      cell: (alias) => (
        <div>
          <p className="font-medium">{alias.alias}</p>
          <p className="text-xs text-muted-foreground">Source: {alias.source}</p>
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Mapped to',
      cell: (alias) => (
        <span className="text-xs">
          {alias.medicine
            ? `${alias.medicine.generic_name} · ${alias.medicine.dosage_form}`
            : alias.product
              ? `Product: ${alias.product.brand_name}`
              : 'No medicine yet'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (alias) => <span className="text-xs font-medium capitalize">{alias.status}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      cell: (alias) =>
        alias.status === 'pending' ? (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={reviewAlias.isPending}
              onClick={() => void review(alias, 'approved')}
            >
              Approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={reviewAlias.isPending}
              onClick={() => void review(alias, 'rejected')}
            >
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">Reviewed</span>
        ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Catalog</h1>
          <p className="text-sm text-muted-foreground">
            Manage shared medicines, brand products, and aliases. Deprecate instead of deleting so
            history stays intact.
          </p>
        </div>
        {tab === 'medicines' ? (
          <Button
            type="button"
            onClick={() => {
              clearDialogState()
              setCreateOpen(true)
            }}
          >
            New medicine
          </Button>
        ) : null}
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

      <div
        role="tablist"
        aria-label="Catalog sections"
        className="flex flex-wrap gap-1 rounded-lg border bg-card p-1"
      >
        {(['medicines', 'products', 'aliases'] as const).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium capitalize',
              tab === item
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted',
            )}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === 'medicines' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <form className="flex flex-1 flex-wrap gap-2" onSubmit={submitMedicineSearch}>
              <Input
                aria-label="Search medicines"
                placeholder="Search name, brand, alias"
                className="max-w-xs"
                value={medicineSearchInput}
                onChange={(event) => setMedicineSearchInput(event.target.value)}
              />
              <Button type="submit" size="sm" variant="outline">
                Search
              </Button>
            </form>
            <select
              aria-label="Medicine status filter"
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={medicineStatus}
              onChange={(event) => {
                setMedicineStatus(event.target.value)
                setMedicinePage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="deprecated">Deprecated</option>
            </select>
          </div>
          {medicines.isError && !medicines.data ? (
            <ErrorState
              title="We could not load medicines"
              message={toApiError(medicines.error).message}
              onRetry={() => void medicines.refetch()}
            />
          ) : (
            <>
              <DataTable
                columns={medicineColumns}
                rows={medicines.data?.data ?? []}
                getRowKey={(m) => m.id}
                isLoading={medicines.isPending}
                empty={<EmptyState title="No medicines found" description="Try another search." />}
              />
              {medicines.data ? (
                <AdminPagination
                  page={medicines.data.meta.current_page}
                  lastPage={medicines.data.meta.last_page}
                  total={medicines.data.meta.total}
                  label="medicines"
                  onPageChange={setMedicinePage}
                />
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {tab === 'products' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <Input
              aria-label="Search products"
              placeholder="Search brand, manufacturer, barcode"
              className="max-w-xs"
              value={productSearch}
              onChange={(event) => {
                setProductSearch(event.target.value)
                setProductPage(1)
              }}
            />
            <select
              aria-label="Product status filter"
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={productStatusFilter}
              onChange={(event) => {
                setProductStatusFilter(event.target.value)
                setProductPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="deprecated">Deprecated</option>
            </select>
          </div>
          {products.isError && !products.data ? (
            <ErrorState
              title="We could not load products"
              message={toApiError(products.error).message}
              onRetry={() => void products.refetch()}
            />
          ) : (
            <>
              <DataTable
                columns={productColumns}
                rows={products.data?.data ?? []}
                getRowKey={(p) => p.id}
                isLoading={products.isPending}
                empty={
                  <EmptyState
                    title="No products found"
                    description="Add products from a medicine in the Medicines tab."
                  />
                }
              />
              {products.data ? (
                <AdminPagination
                  page={products.data.meta.current_page}
                  lastPage={products.data.meta.last_page}
                  total={products.data.meta.total}
                  label="products"
                  onPageChange={setProductPage}
                />
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {tab === 'aliases' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <Input
              aria-label="Search aliases"
              placeholder="Search alias"
              className="max-w-xs"
              value={aliasSearch}
              onChange={(event) => {
                setAliasSearch(event.target.value)
                setAliasPage(1)
              }}
            />
            <select
              aria-label="Alias status filter"
              className="h-8 rounded-lg border bg-background px-2 text-xs"
              value={aliasStatus}
              onChange={(event) => {
                setAliasStatus(event.target.value)
                setAliasPage(1)
              }}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          {aliases.isError && !aliases.data ? (
            <ErrorState
              title="We could not load aliases"
              message={toApiError(aliases.error).message}
              onRetry={() => void aliases.refetch()}
            />
          ) : (
            <>
              <DataTable
                columns={aliasColumns}
                rows={aliases.data?.data ?? []}
                getRowKey={(a) => a.id}
                isLoading={aliases.isPending}
                empty={
                  <EmptyState
                    title="No aliases found"
                    description="No aliases match this filter."
                  />
                }
              />
              {aliases.data ? (
                <AdminPagination
                  page={aliases.data.meta.current_page}
                  lastPage={aliases.data.meta.last_page}
                  total={aliases.data.meta.total}
                  label="aliases"
                  onPageChange={setAliasPage}
                />
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <Dialog
        open={createOpen}
        onOpenChange={(next) => !next && !createMedicine.isPending && setCreateOpen(false)}
      >
        <DialogContent className="sm:max-w-lg">
          <form
            className="space-y-4"
            onSubmit={(event) => void submitCreateMedicine(event)}
            noValidate
          >
            <DialogHeader>
              <DialogTitle>New medicine</DialogTitle>
              <DialogDescription>
                Add a generic medicine with at least one active ingredient.
              </DialogDescription>
            </DialogHeader>
            {dialogError ? (
              <Alert variant="destructive">
                <AlertDescription>{dialogError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-med-name">Generic name</Label>
                <Input
                  id="new-med-name"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                />
                {dialogFields.generic_name ? (
                  <p className="text-xs text-destructive">{dialogFields.generic_name}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-med-form">Dosage form</Label>
                <Input
                  id="new-med-form"
                  value={newForm}
                  onChange={(event) => setNewForm(event.target.value)}
                  placeholder="tablet, capsule, syrup"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="new-ing-name">Ingredient name</Label>
                <Input
                  id="new-ing-name"
                  value={newIngredient}
                  onChange={(event) => setNewIngredient(event.target.value)}
                  placeholder="e.g. Paracetamol"
                />
                {dialogFields['ingredients.0.name'] ? (
                  <p className="text-xs text-destructive">{dialogFields['ingredients.0.name']}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-ing-value">Strength value</Label>
                <Input
                  id="new-ing-value"
                  inputMode="decimal"
                  value={newValue}
                  onChange={(event) => setNewValue(event.target.value)}
                  placeholder="500"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-ing-unit">Strength unit</Label>
                <Input
                  id="new-ing-unit"
                  value={newUnit}
                  onChange={(event) => setNewUnit(event.target.value)}
                  placeholder="mg"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={newRx}
                onChange={(event) => setNewRx(event.target.checked)}
              />
              Prescription only
            </label>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={createMedicine.isPending}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMedicine.isPending}>
                {createMedicine.isPending ? 'Creating…' : 'Create medicine'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingMedicine !== null}
        onOpenChange={(next) => !next && !updateMedicine.isPending && setEditingMedicine(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <form
            className="space-y-4"
            onSubmit={(event) => void submitEditMedicine(event)}
            noValidate
          >
            <DialogHeader>
              <DialogTitle>Edit medicine</DialogTitle>
              <DialogDescription>{editingMedicine?.label}</DialogDescription>
            </DialogHeader>
            {dialogError ? (
              <Alert variant="destructive">
                <AlertDescription>{dialogError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="edit-med-name">Generic name</Label>
                <Input
                  id="edit-med-name"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-med-form">Dosage form</Label>
                <Input
                  id="edit-med-form"
                  value={editForm}
                  onChange={(event) => setEditForm(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-med-status">Status</Label>
                <select
                  id="edit-med-status"
                  className={SELECT_CLASS}
                  value={editStatus}
                  onChange={(event) => setEditStatus(event.target.value as 'active' | 'deprecated')}
                >
                  <option value="active">Active</option>
                  <option value="deprecated">Deprecated</option>
                </select>
              </div>
              <label className="flex items-center gap-2 self-end text-sm">
                <input
                  type="checkbox"
                  checked={editRx}
                  onChange={(event) => setEditRx(event.target.checked)}
                />
                Prescription only
              </label>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={updateMedicine.isPending}
                onClick={() => setEditingMedicine(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateMedicine.isPending}>
                {updateMedicine.isPending ? 'Saving…' : 'Save medicine'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={productMedicine !== null || editingProduct !== null}
        onOpenChange={(next) => {
          if (!next && !createProduct.isPending && !updateProduct.isPending) {
            setProductMedicine(null)
            setEditingProduct(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <form className="space-y-4" onSubmit={(event) => void submitProduct(event)} noValidate>
            <DialogHeader>
              <DialogTitle>{editingProduct ? 'Edit product' : 'Add product'}</DialogTitle>
              <DialogDescription>
                {editingProduct ? editingProduct.brand_name : productMedicine?.label}
              </DialogDescription>
            </DialogHeader>
            {dialogError ? (
              <Alert variant="destructive">
                <AlertDescription>{dialogError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="product-brand">Brand name</Label>
                <Input
                  id="product-brand"
                  value={brand}
                  onChange={(event) => setBrand(event.target.value)}
                />
                {dialogFields.brand_name ? (
                  <p className="text-xs text-destructive">{dialogFields.brand_name}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-manufacturer">Manufacturer</Label>
                <Input
                  id="product-manufacturer"
                  value={manufacturer}
                  onChange={(event) => setManufacturer(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-pack-size">Pack size</Label>
                <Input
                  id="product-pack-size"
                  inputMode="numeric"
                  value={packSize}
                  onChange={(event) => setPackSize(event.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-pack-unit">Pack unit</Label>
                <Input
                  id="product-pack-unit"
                  value={packUnit}
                  onChange={(event) => setPackUnit(event.target.value)}
                  placeholder="tablet"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-barcode">Barcode</Label>
                <Input
                  id="product-barcode"
                  value={barcode}
                  onChange={(event) => setBarcode(event.target.value)}
                />
                {dialogFields.barcode ? (
                  <p className="text-xs text-destructive">{dialogFields.barcode}</p>
                ) : null}
              </div>
              <div className="space-y-1">
                <Label htmlFor="product-status">Status</Label>
                <select
                  id="product-status"
                  className={SELECT_CLASS}
                  value={productStatus}
                  onChange={(event) =>
                    setProductStatus(event.target.value as 'active' | 'deprecated')
                  }
                >
                  <option value="active">Active</option>
                  <option value="deprecated">Deprecated</option>
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={createProduct.isPending || updateProduct.isPending}
                onClick={() => {
                  setProductMedicine(null)
                  setEditingProduct(null)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createProduct.isPending || updateProduct.isPending}>
                {createProduct.isPending || updateProduct.isPending ? 'Saving…' : 'Save product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
