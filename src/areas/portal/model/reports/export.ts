import { buildCsv } from '@/shared/lib/csv'
import { lastConfirmedDescription } from '@/areas/portal/model/dashboard/staleness'
import { formatStockSummary } from '@/areas/portal/model/inventory/stock'
import {
  formatAuditValue,
  suggestionText,
  type AuditLogEntry,
  type CatalogSuggestion,
  type ReportItem,
  type ReportMovement,
} from '@/areas/portal/model/reports/types'

export function buildLowStockCsv(rows: ReportItem[]): string {
  return buildCsv<ReportItem>(
    [
      { header: 'item', value: (item) => item.local_name },
      { header: 'branch', value: (item) => item.branch.name },
      { header: 'stock', value: (item) => formatStockSummary(item) },
      { header: 'threshold', value: (item) => item.low_stock_threshold ?? '' },
      { header: 'availability', value: (item) => item.availability ?? '' },
      { header: 'freshness', value: (item) => item.freshness },
    ],
    rows,
  )
}

export function buildStaleItemsCsv(rows: ReportItem[]): string {
  return buildCsv<ReportItem>(
    [
      { header: 'item', value: (item) => item.local_name },
      { header: 'branch', value: (item) => item.branch.name },
      { header: 'stock', value: (item) => formatStockSummary(item) },
      { header: 'freshness', value: (item) => item.freshness },
      { header: 'last_confirmed', value: (item) => item.last_stock_confirmed_at ?? '' },
      {
        header: 'description',
        value: (item) => lastConfirmedDescription(item.last_stock_confirmed_at),
      },
    ],
    rows,
  )
}

export function buildMovementsCsv(rows: ReportMovement[]): string {
  return buildCsv<ReportMovement>(
    [
      { header: 'date', value: (row) => row.created_at ?? '' },
      { header: 'type', value: (row) => row.type },
      { header: 'item', value: (row) => row.item.local_name },
      { header: 'branch', value: (row) => row.branch.name },
      { header: 'quantity_delta', value: (row) => row.quantity_delta },
      { header: 'quantity_after', value: (row) => row.quantity_after },
      { header: 'reason', value: (row) => row.reason ?? '' },
      { header: 'staff', value: (row) => row.user?.name ?? '' },
    ],
    rows,
  )
}

export function buildStaffActivityCsv(rows: AuditLogEntry[]): string {
  return buildCsv<AuditLogEntry>(
    [
      { header: 'date', value: (row) => row.created_at ?? '' },
      { header: 'actor', value: (row) => row.actor?.name ?? 'System' },
      { header: 'action', value: (row) => row.action },
      { header: 'subject_type', value: (row) => row.subject_type ?? '' },
      { header: 'subject_id', value: (row) => row.subject_id ?? '' },
      { header: 'after', value: (row) => formatAuditValue(row.after) },
    ],
    rows,
  )
}

export function buildAuditCsv(rows: AuditLogEntry[]): string {
  return buildCsv<AuditLogEntry>(
    [
      { header: 'date', value: (row) => row.created_at ?? '' },
      { header: 'actor', value: (row) => row.actor?.name ?? 'System' },
      { header: 'actor_email', value: (row) => row.actor?.email ?? '' },
      { header: 'action', value: (row) => row.action },
      { header: 'subject_type', value: (row) => row.subject_type ?? '' },
      { header: 'subject_id', value: (row) => row.subject_id ?? '' },
      { header: 'before', value: (row) => formatAuditValue(row.before) },
      { header: 'after', value: (row) => formatAuditValue(row.after) },
    ],
    rows,
  )
}

export function buildSuggestionsCsv(rows: CatalogSuggestion[]): string {
  return buildCsv<CatalogSuggestion>(
    [
      { header: 'proposed_name', value: (row) => suggestionText(row, 'proposed_name') },
      { header: 'strength', value: (row) => suggestionText(row, 'strength') },
      { header: 'dosage_form', value: (row) => suggestionText(row, 'dosage_form') },
      { header: 'brand', value: (row) => suggestionText(row, 'brand') },
      { header: 'notes', value: (row) => suggestionText(row, 'notes') },
      { header: 'status', value: (row) => row.status },
      { header: 'submitted_by', value: (row) => row.submitted_by?.email ?? '' },
      { header: 'resolved_to', value: (row) => row.resolved_to_medicine?.label ?? '' },
      { header: 'created_at', value: (row) => row.created_at ?? '' },
    ],
    rows,
  )
}
