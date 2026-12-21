import { describe, expect, it } from 'vitest'
import { ApiError } from '@/shared/api/errors'
import {
  POLL_BACKOFF_MS,
  POLL_INTERVAL_MS,
  SNAPSHOT_BANNER,
  buildRejectedRowsCsv,
  columnLabel,
  draftFromMapping,
  headersFromRawData,
  isDuplicateFileError,
  isImportBusy,
  mappingFromDraft,
  needsReview,
  pollIntervalFor,
  stepForImport,
  validateMappingDraft,
  validateUploadFile,
} from '@/areas/portal/model/imports/helpers'
import type { ImportRecord, ImportRow } from '@/areas/portal/model/imports/types'

function importRecord(overrides: Partial<ImportRecord> = {}): ImportRecord {
  return {
    id: 'import-1',
    mode: 'snapshot',
    status: 'previewed',
    branch: { id: 'branch-1', name: 'Demo Pharmacy - Downtown' },
    original_filename: 'stock.csv',
    mime_type: 'text/csv',
    size_bytes: 2048,
    file_hash: 'hash',
    header_row: 1,
    column_mapping: { local_name: 0, quantity: 1 },
    total_rows: 3,
    counts: { create: 2, update: 1, skip: 0, reject: 0 },
    error_summary: null,
    failure_message: null,
    uploaded_by: null,
    approved_at: null,
    completed_at: null,
    cancelled_at: null,
    created_at: '2026-12-21T00:00:00Z',
    ...overrides,
  }
}

function importRow(overrides: Partial<ImportRow> = {}): ImportRow {
  return {
    id: 'row-1',
    row_number: 2,
    action: 'create',
    match_status: 'suggested',
    raw_data: { 'Medicine Name': '=Paracetamol', Qty: '10' },
    normalized_data: { local_name: 'Paracetamol', quantity: 10 },
    match_candidates: [{ medicine_id: 'med-1', label: 'Paracetamol tablet' }],
    medicine: null,
    product: null,
    inventory_item_id: null,
    error_code: null,
    error_message: null,
    ...overrides,
  }
}

describe('import wizard helpers', () => {
  it('validates upload extensions and size on the client', () => {
    expect(validateUploadFile(null)).toMatch(/Choose a file/i)
    expect(validateUploadFile({ name: 'stock.csv', size: 100 })).toBeNull()
    expect(validateUploadFile({ name: 'stock.XLSX', size: 100 })).toBeNull()
    expect(validateUploadFile({ name: 'stock.ods', size: 100 })).toBeNull()
    expect(validateUploadFile({ name: 'stock.pdf', size: 100 })).toMatch(/Unsupported file type/i)
    expect(validateUploadFile({ name: 'stock.csv', size: 0 })).toMatch(/empty/i)
    expect(validateUploadFile({ name: 'stock.csv', size: 11 * 1024 * 1024 })).toMatch(
      /larger than 10 MB/i,
    )
  })

  it('derives wizard steps from server status so reloads resume correctly', () => {
    expect(stepForImport(null)).toBe(1)
    expect(stepForImport(importRecord({ status: 'uploaded' }))).toBe(2)
    expect(stepForImport(importRecord({ status: 'parsing' }))).toBe(2)
    expect(stepForImport(importRecord({ status: 'previewing' }))).toBe(2)
    expect(stepForImport(importRecord({ status: 'previewed' }))).toBe(4)
    expect(stepForImport(importRecord({ status: 'approved' }))).toBe(6)
    expect(stepForImport(importRecord({ status: 'loading' }))).toBe(6)
    expect(stepForImport(importRecord({ status: 'completed' }))).toBe(6)
    expect(stepForImport(importRecord({ status: 'cancelled' }))).toBe(6)
    expect(stepForImport(importRecord({ status: 'failed', approved_at: null }))).toBe(2)
    expect(
      stepForImport(importRecord({ status: 'failed', approved_at: '2026-12-21T01:00:00Z' })),
    ).toBe(6)
  })

  it('polls every 2s, backs off to 5s, and stops when hidden or terminal', () => {
    expect(pollIntervalFor('uploaded', 0, false)).toBe(POLL_INTERVAL_MS)
    expect(pollIntervalFor('parsing', 9, false)).toBe(POLL_INTERVAL_MS)
    expect(pollIntervalFor('parsing', 10, false)).toBe(POLL_BACKOFF_MS)
    expect(pollIntervalFor('loading', 20, false)).toBe(POLL_BACKOFF_MS)
    expect(pollIntervalFor('parsing', 0, true)).toBeNull()
    expect(pollIntervalFor('previewed', 0, false)).toBeNull()
    expect(pollIntervalFor('completed', 0, false)).toBeNull()
    expect(pollIntervalFor('failed', 0, false)).toBeNull()
    expect(isImportBusy('approved')).toBe(true)
    expect(isImportBusy('previewed')).toBe(false)
  })

  it('builds, validates, and converts column mappings', () => {
    const draft = draftFromMapping({ local_name: 0, quantity: 2, availability: 9 })
    expect(draft.local_name).toBe(0)
    expect(draft.quantity).toBe(2)
    expect(draft.unit).toBeNull()
    expect(validateMappingDraft(draft)).toBeNull()
    expect(mappingFromDraft(draft)).toEqual({ local_name: 0, quantity: 2, availability: 9 })

    expect(validateMappingDraft({ ...draft, local_name: null })).toMatch(/item \/ medicine name/i)
    expect(validateMappingDraft({ ...draft, quantity: null, availability: null })).toMatch(
      /quantity or the availability/i,
    )

    // Unknown canonical keys are ignored.
    expect(draftFromMapping({ local_name: 1, bogus: 4 }).local_name).toBe(1)
    expect(draftFromMapping({ local_name: -1 }).local_name).toBeNull()
  })

  it('derives headers, labels, review flags, and rejected-row CSV safely', () => {
    const row = importRow()
    expect(headersFromRawData(row.raw_data)).toEqual(['Medicine Name', 'Qty'])
    expect(columnLabel(0, ['Medicine Name', 'Qty'])).toBe('Medicine Name')
    expect(columnLabel(3, ['Medicine Name', 'Qty'])).toBe('Column 4')

    expect(needsReview(importRow({ match_status: 'suggested' }))).toBe(true)
    expect(needsReview(importRow({ match_status: 'unmatched' }))).toBe(true)
    expect(needsReview(importRow({ match_status: 'confirmed' }))).toBe(false)
    expect(needsReview(importRow({ action: 'skip', match_status: 'unmatched' }))).toBe(false)

    const csv = buildRejectedRowsCsv([
      importRow({
        action: 'reject',
        match_status: 'unmatched',
        normalized_data: { local_name: '=cmd|calc' },
        error_code: 'invalid_quantity',
        error_message: '+bad quantity',
        raw_data: { 'Medicine Name': '=cmd|calc' },
      }),
    ])
    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('row_number,item_name,error_code,error_message,raw_row')
    expect(lines[1]).toContain("'=cmd|calc")
    expect(lines[1]).toContain("'+bad quantity")
    expect(SNAPSHOT_BANNER).toMatch(/flagged/i)
    expect(SNAPSHOT_BANNER).toMatch(/not deleted/i)
  })

  it('recognises duplicate-file errors from 409 or the validation message', () => {
    expect(isDuplicateFileError(new ApiError('Conflict', 409, 'conflict'))).toBe(true)
    expect(
      isDuplicateFileError(
        new ApiError('Validation failed', 422, 'validation_failed', {
          file: [
            'This file has already been applied to this branch. Pass force=true to intentionally apply it again.',
          ],
        }),
      ),
    ).toBe(true)
    expect(
      isDuplicateFileError(
        new ApiError('Validation failed', 422, 'validation_failed', { file: ['Too big'] }),
      ),
    ).toBe(false)
    expect(isDuplicateFileError(new Error('nope'))).toBe(false)
  })
})
