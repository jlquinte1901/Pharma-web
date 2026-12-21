import { ApiError } from '@/shared/api/errors'
import { buildCsv } from '@/shared/lib/csv'
import type {
  ImportMatchStatus,
  ImportMode,
  ImportRecord,
  ImportRow,
  ImportRowAction,
  ImportStatus,
} from '@/areas/portal/model/imports/types'

export const UPLOAD_MAX_BYTES = 10 * 1024 * 1024
export const UPLOAD_ALLOWED_EXTENSIONS = ['csv', 'xlsx', 'ods'] as const
export const POLL_INTERVAL_MS = 2000
export const POLL_BACKOFF_MS = 5000
export const POLL_BACKOFF_AFTER_ATTEMPTS = 10

export const SNAPSHOT_BANNER =
  'Items missing from this file will be flagged as “not in latest snapshot”, not deleted.'

export const MODE_OPTIONS: Array<{ value: ImportMode; label: string; description: string }> = [
  {
    value: 'snapshot',
    label: 'Snapshot (full stock count)',
    description:
      'Use when the file lists every item for this branch. Missing items are flagged, never deleted.',
  },
  {
    value: 'partial',
    label: 'Partial update',
    description:
      'Use when the file only contains some items (for example deliveries or a category count). Items not in the file are left untouched.',
  },
]

export const IMPORT_STEPS = [
  'Upload file',
  'Parse & detect',
  'Column mapping',
  'Preview',
  'Match review',
  'Approve & load',
] as const

export type ImportStep = 1 | 2 | 3 | 4 | 5 | 6

export type ImportStatusMeta = { label: string; className: string }

const STATUS_META: Record<ImportStatus, ImportStatusMeta> = {
  uploaded: { label: 'Uploaded', className: 'bg-muted text-foreground' },
  parsing: { label: 'Parsing…', className: 'bg-primary/10 text-primary' },
  parsed: { label: 'Parsed', className: 'bg-primary/10 text-primary' },
  mapped: { label: 'Mapping', className: 'bg-primary/10 text-primary' },
  previewing: { label: 'Building preview…', className: 'bg-primary/10 text-primary' },
  previewed: { label: 'Preview ready', className: 'bg-status-low/10 text-status-low' },
  approved: { label: 'Approved — loading…', className: 'bg-primary/10 text-primary' },
  loading: { label: 'Loading stock…', className: 'bg-primary/10 text-primary' },
  completed: { label: 'Completed', className: 'bg-status-in-stock/10 text-status-in-stock' },
  failed: { label: 'Failed', className: 'bg-status-out/10 text-status-out' },
  cancelled: { label: 'Cancelled', className: 'bg-muted text-muted-foreground' },
  expired: { label: 'Expired', className: 'bg-muted text-muted-foreground' },
}

export function importStatusMeta(status: ImportStatus): ImportStatusMeta {
  return STATUS_META[status] ?? { label: status, className: 'bg-muted text-foreground' }
}

export function isImportBusy(status: ImportStatus): boolean {
  return (
    status === 'uploaded' ||
    status === 'parsing' ||
    status === 'parsed' ||
    status === 'mapped' ||
    status === 'previewing' ||
    status === 'approved' ||
    status === 'loading'
  )
}

export function isImportTerminal(status: ImportStatus): boolean {
  return (
    status === 'completed' || status === 'failed' || status === 'cancelled' || status === 'expired'
  )
}

export function validateUploadFile(file: { name: string; size: number } | null): string | null {
  if (!file) {
    return 'Choose a file to import.'
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''

  if (!(UPLOAD_ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
    return 'Unsupported file type. Upload a .csv, .xlsx, or .ods file.'
  }

  if (file.size <= 0) {
    return 'The selected file is empty.'
  }

  if (file.size > UPLOAD_MAX_BYTES) {
    return 'File is larger than 10 MB. Split it into smaller files.'
  }

  return null
}

/**
 * Polling interval for server status: 2 s, backing off to 5 s after several
 * attempts. Stops when the tab is hidden or the status is terminal/previewed.
 */
export function pollIntervalFor(
  status: ImportStatus,
  attempts: number,
  hidden: boolean,
): number | null {
  if (hidden || !isImportBusy(status)) {
    return null
  }

  return attempts >= POLL_BACKOFF_AFTER_ATTEMPTS ? POLL_BACKOFF_MS : POLL_INTERVAL_MS
}

/**
 * Server-driven wizard step so reloading resumes in the right place.
 * A freshly uploaded import walks through mapping before preview; an already
 * previewed import resumes at the preview step (mapping stays editable).
 */
export function stepForImport(record: ImportRecord | null): ImportStep {
  if (!record) {
    return 1
  }

  switch (record.status) {
    case 'uploaded':
    case 'parsing':
    case 'parsed':
    case 'mapped':
    case 'previewing':
      return 2
    case 'previewed':
      return 4
    case 'approved':
    case 'loading':
    case 'completed':
      return 6
    case 'failed':
      return record.approved_at ? 6 : 2
    case 'cancelled':
      return 6
    case 'expired':
      return 1
  }
}

export type MappingFieldKey =
  | 'local_name'
  | 'quantity'
  | 'availability'
  | 'unit'
  | 'price'
  | 'sku'
  | 'low_stock_threshold'
  | 'strength'
  | 'dosage_form'
  | 'brand'
  | 'barcode'

export const IMPORT_MAPPING_FIELDS: Array<{
  key: MappingFieldKey
  label: string
  hint: string
}> = [
  { key: 'local_name', label: 'Item / medicine name', hint: 'Required' },
  { key: 'quantity', label: 'Quantity on hand', hint: 'Quantity or availability is required' },
  {
    key: 'availability',
    label: 'Availability / stock status',
    hint: 'For files that list status instead of a quantity',
  },
  { key: 'unit', label: 'Unit (tablet, capsule, box…)', hint: 'Defaults to unit if missing' },
  { key: 'price', label: 'Price (PHP)', hint: 'Optional' },
  { key: 'sku', label: 'SKU / item code', hint: 'Used to match existing items' },
  { key: 'low_stock_threshold', label: 'Low-stock threshold', hint: 'Optional' },
  { key: 'strength', label: 'Strength', hint: 'Used for catalog matching' },
  { key: 'dosage_form', label: 'Dosage form', hint: 'Used for catalog matching' },
  { key: 'brand', label: 'Brand', hint: 'Used for catalog matching' },
  { key: 'barcode', label: 'Barcode', hint: 'Optional' },
]

export type MappingDraft = Record<MappingFieldKey, number | null>

export function emptyMappingDraft(): MappingDraft {
  const draft = {} as MappingDraft

  for (const field of IMPORT_MAPPING_FIELDS) {
    draft[field.key] = null
  }

  return draft
}

export function draftFromMapping(mapping: Record<string, number> | null | undefined): MappingDraft {
  const draft = emptyMappingDraft()

  if (!mapping) {
    return draft
  }

  for (const field of IMPORT_MAPPING_FIELDS) {
    const index = mapping[field.key]
    draft[field.key] =
      typeof index === 'number' && Number.isInteger(index) && index >= 0 ? index : null
  }

  return draft
}

export function mappingFromDraft(draft: MappingDraft): Record<string, number> {
  const mapping: Record<string, number> = {}

  for (const field of IMPORT_MAPPING_FIELDS) {
    const index = draft[field.key]

    if (index !== null && index >= 0) {
      mapping[field.key] = index
    }
  }

  return mapping
}

export function validateMappingDraft(draft: MappingDraft): string | null {
  if (draft.local_name === null) {
    return 'Map the item / medicine name column.'
  }

  if (draft.quantity === null && draft.availability === null) {
    return 'Map either the quantity or the availability column.'
  }

  return null
}

export function headersFromRawData(rawData: Record<string, unknown>): string[] {
  return Object.keys(rawData)
}

export function columnLabel(index: number, headers: string[]): string {
  const header = headers[index]?.trim()

  return header ? `${header}` : `Column ${index + 1}`
}

export function normalizedText(row: ImportRow, key: string): string {
  const value = row.normalized_data?.[key]

  if (value === null || value === undefined || value === '') {
    return '—'
  }

  return String(value)
}

export function needsReview(row: ImportRow): boolean {
  return (row.action === 'create' || row.action === 'update') && row.match_status !== 'confirmed'
}

export const ROW_ACTION_META: Record<ImportRowAction, ImportStatusMeta> = {
  create: { label: 'Create', className: 'bg-status-in-stock/10 text-status-in-stock' },
  update: { label: 'Update', className: 'bg-primary/10 text-primary' },
  skip: { label: 'Skip', className: 'bg-muted text-muted-foreground' },
  reject: { label: 'Reject', className: 'bg-status-out/10 text-status-out' },
}

export const MATCH_STATUS_META: Record<ImportMatchStatus, ImportStatusMeta> = {
  confirmed: { label: 'Matched', className: 'bg-status-in-stock/10 text-status-in-stock' },
  suggested: { label: 'Needs review', className: 'bg-status-low/10 text-status-low' },
  unmatched: { label: 'Unmatched', className: 'bg-muted text-foreground' },
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB'
  }

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function isDuplicateFileError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false
  }

  if (error.status === 409) {
    return true
  }

  return Boolean(
    error.errors.file?.some((message) => message.toLowerCase().includes('already been applied')),
  )
}

export function buildRejectedRowsCsv(rows: ImportRow[]): string {
  return buildCsv<ImportRow>(
    [
      { header: 'row_number', value: (row) => row.row_number },
      {
        header: 'item_name',
        value: (row) => String(row.normalized_data?.local_name ?? ''),
      },
      { header: 'error_code', value: (row) => row.error_code ?? '' },
      { header: 'error_message', value: (row) => row.error_message ?? '' },
      { header: 'raw_row', value: (row) => JSON.stringify(row.raw_data) },
    ],
    rows,
  )
}
