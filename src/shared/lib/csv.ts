export type CsvColumn<T> = {
  header: string
  value: (row: T) => unknown
}

const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r']

/**
 * Neutralises spreadsheet formula injection by prefixing cells that start with
 * =, +, -, @, tab, or carriage return with a single quote. Numbers (including
 * negative numbers) are emitted as-is.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : ''
  }

  const text = typeof value === 'string' ? value : String(value)

  if (text.length === 0) {
    return ''
  }

  return FORMULA_PREFIXES.some((prefix) => text.startsWith(prefix)) ? `'${text}` : text
}

function escapeCsvCell(value: unknown): string {
  const safe = sanitizeCsvCell(value)

  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }

  return safe
}

export function buildCsv<T>(columns: Array<CsvColumn<T>>, rows: T[]): string {
  const lines = [columns.map((column) => escapeCsvCell(column.header)).join(',')]

  for (const row of rows) {
    lines.push(columns.map((column) => escapeCsvCell(column.value(row))).join(','))
  }

  return lines.join('\r\n')
}

export function downloadCsv(filename: string, csv: string): void {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return
  }

  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
