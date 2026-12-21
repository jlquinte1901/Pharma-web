import { describe, expect, it } from 'vitest'
import {
  buildAuditCsv,
  buildLowStockCsv,
  buildMovementsCsv,
  buildStaffActivityCsv,
  buildStaleItemsCsv,
  buildSuggestionsCsv,
} from '@/areas/portal/model/reports/export'
import { reportActionLabel, formatAuditValue } from '@/areas/portal/model/reports/types'
import { buildInventoryItem, buildPortalBranch } from '@/test/fixtures/portal'

const branch = {
  id: 'branch-1',
  name: '=Branch Formula',
  status: 'active',
  city_municipality: 'Butuan City',
  province: 'Agusan del Norte',
  verification_status: 'declared',
}

describe('report CSV exports', () => {
  it('protects every report export against formula injection', () => {
    const item = {
      ...buildInventoryItem({
        local_name: '+cmd|calc',
        quantity: 3,
        low_stock_threshold: 5,
        availability: 'low',
        freshness: 'fresh',
      }),
      branch,
    }

    const lowStock = buildLowStockCsv([item]).split('\r\n')[1]
    expect(lowStock).toContain("'+cmd|calc")
    expect(lowStock).toContain("'=Branch Formula")

    const stale = buildStaleItemsCsv([item]).split('\r\n')[1]
    expect(stale).toContain("'+cmd|calc")

    const movement = {
      id: 'mov-1',
      type: 'sale_adjustment' as const,
      quantity_delta: -2,
      quantity_after: 3,
      reason: '=SUM(A1:A2)',
      item: { id: 'item-1', local_name: '@danger' },
      branch,
      user: { id: 'user-1', name: '-Staff', email: 'staff@example.com' },
      created_at: '2026-12-21T00:00:00Z',
    }

    const movementLine = buildMovementsCsv([movement]).split('\r\n')[1]
    expect(movementLine).toContain("'=SUM(A1:A2)")
    expect(movementLine).toContain("'@danger")
    expect(movementLine).toContain("'-Staff")
    // Numeric cells stay numeric (including negatives).
    expect(movementLine).toContain(',-2,3,')

    const audit = {
      id: 'audit-1',
      action: 'inventory.adjusted',
      actor: { id: 'user-1', name: '=Actor', email: 'actor@example.com' },
      subject_type: 'InventoryItem',
      subject_id: 'item-1',
      before: { note: '=1+1' },
      after: { note: '@SUM(1,2)' },
      ip_address: '127.0.0.1',
      user_agent: 'test',
      created_at: '2026-12-21T00:00:00Z',
    }

    const activityLine = buildStaffActivityCsv([audit]).split('\r\n')[1]
    expect(activityLine).toContain("'=Actor")
    expect(activityLine).not.toContain('\'{"note"')
    expect(buildAuditCsv([audit])).toContain('inventory.adjusted')

    const suggestion = {
      id: 'suggestion-1',
      proposed_data: {
        proposed_name: '=cmd',
        strength: '+500 mg',
        dosage_form: '@tablet',
        notes: '-note',
      },
      status: 'pending' as const,
      submitted_by: { id: 'user-1', name: 'Owner', email: 'owner@example.com' },
      resolved_to_medicine: null,
      created_at: '2026-12-21T00:00:00Z',
      updated_at: null,
    }

    const suggestionLine = buildSuggestionsCsv([suggestion]).split('\r\n')[1]
    expect(suggestionLine).toContain("'=cmd")
    expect(suggestionLine).toContain("'+500 mg")
    expect(suggestionLine).toContain("'@tablet")
    expect(suggestionLine).toContain("'-note")
  })

  it('formats audit labels and values as plain text', () => {
    expect(reportActionLabel('inventory.adjusted')).toBe('Stock adjusted')
    expect(reportActionLabel('custom.event_name')).toBe('Custom event name')
    expect(formatAuditValue(null)).toBe('—')
    expect(formatAuditValue({ a: 1 })).toBe('{"a":1}')
    expect(buildPortalBranch().name).toBe('Demo Pharmacy - Downtown')
  })
})
