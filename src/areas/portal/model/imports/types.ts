export type ImportMode = 'snapshot' | 'partial'

export type ImportStatus =
  | 'uploaded'
  | 'parsing'
  | 'parsed'
  | 'mapped'
  | 'previewing'
  | 'previewed'
  | 'approved'
  | 'loading'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'expired'

export type ImportRowAction = 'create' | 'update' | 'skip' | 'reject'

export type ImportMatchStatus = 'unmatched' | 'suggested' | 'confirmed'

export type ImportRecord = {
  id: string
  mode: ImportMode
  status: ImportStatus
  branch: { id: string; name: string }
  original_filename: string
  mime_type: string | null
  size_bytes: number
  file_hash: string
  header_row: number | null
  column_mapping: Record<string, number> | null
  total_rows: number
  counts: {
    create: number
    update: number
    skip: number
    reject: number
  }
  error_summary: Record<string, number> | null
  failure_message: string | null
  uploaded_by: { id: string; name: string; email: string } | null
  approved_at: string | null
  completed_at: string | null
  cancelled_at: string | null
  created_at: string | null
}

export type ImportRow = {
  id: string
  row_number: number
  action: ImportRowAction
  match_status: ImportMatchStatus
  raw_data: Record<string, unknown>
  normalized_data: Record<string, unknown> | null
  match_candidates: Array<{ medicine_id?: string; label?: string }> | null
  medicine: { id: string; generic_name: string; dosage_form: string } | null
  product: { id: string; brand_name: string } | null
  inventory_item_id: string | null
  error_code: string | null
  error_message: string | null
}

export type ImportTemplate = {
  id: string
  name: string
  branch_id: string | null
  column_mapping: Record<string, number>
  created_at: string | null
  updated_at: string | null
}

export type ImportListParams = {
  status?: ImportStatus
  mode?: ImportMode
  page?: number
  per_page?: number
}

export type ImportRowListParams = {
  action?: ImportRowAction
  match_status?: ImportMatchStatus
  page?: number
  per_page?: number
}
