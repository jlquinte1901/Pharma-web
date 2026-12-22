import { describe, expect, it } from 'vitest'
import { buildCsv, sanitizeCsvCell } from '@/shared/lib/csv'

describe('CSV export safety', () => {
  it('prefixes formula-injection payloads in string cells only', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(sanitizeCsvCell('+cmd|calc')).toBe("'+cmd|calc")
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3")
    expect(sanitizeCsvCell('@SUM(1,2)')).toBe("'@SUM(1,2)")
    expect(sanitizeCsvCell('\t=1+1')).toBe("'\t=1+1")
    expect(sanitizeCsvCell('\r=1+1')).toBe("'\r=1+1")

    // Numeric cells stay numeric, including negatives.
    expect(sanitizeCsvCell(-5)).toBe('-5')
    expect(sanitizeCsvCell(12.5)).toBe('12.5')
    expect(sanitizeCsvCell('Paracetamol 500 mg')).toBe('Paracetamol 500 mg')
    expect(sanitizeCsvCell(null)).toBe('')
  })

  it('quotes commas, quotes, and newlines and builds a valid CSV', () => {
    const csv = buildCsv(
      [
        { header: 'Name', value: (row: { name: string }) => row.name },
        { header: 'Note', value: (row: { name: string }) => row.name },
        { header: 'Change', value: () => -3 },
      ],
      [{ name: '=HYPERLINK("http://evil")' }, { name: 'Plain, "quoted"' }],
    )

    const lines = csv.split('\r\n')
    expect(lines[0]).toBe('Name,Note,Change')
    expect(lines[1]).toBe('"\'=HYPERLINK(""http://evil"")","\'=HYPERLINK(""http://evil"")",-3')
    expect(lines[2]).toBe('"Plain, ""quoted""","Plain, ""quoted""",-3')
  })
})
