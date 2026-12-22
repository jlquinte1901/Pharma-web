import { useEffect, useId, useMemo, useState } from 'react'
import { useSaveImportTemplate, useUpdateImportMapping } from '@/areas/portal/api/importMutations'
import { useImportRows } from '@/areas/portal/api/importQueries'
import {
  IMPORT_MAPPING_FIELDS,
  SNAPSHOT_BANNER,
  columnLabel,
  draftFromMapping,
  mappingFromDraft,
  validateMappingDraft,
  type MappingDraft,
} from '@/areas/portal/model/imports/helpers'
import type { ImportRecord, ImportTemplate } from '@/areas/portal/model/imports/types'
import { apiErrorMessage, apiFieldErrors } from '@/shared/api/errors'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type MappingStepProps = {
  organizationId: string
  branchId: string
  record: ImportRecord
  templates: ImportTemplate[]
  initialTemplateId?: string | null
  onContinue: (record: ImportRecord) => void
  onBack: () => void
}

export function MappingStep({
  organizationId,
  branchId,
  record,
  templates,
  initialTemplateId = null,
  onContinue,
  onBack,
}: MappingStepProps) {
  const fieldId = useId()
  const applyMapping = useUpdateImportMapping(organizationId, branchId, record.id)
  const saveTemplate = useSaveImportTemplate(organizationId, branchId)
  const firstRow = useImportRows(
    organizationId,
    branchId,
    record.id,
    { page: 1, per_page: 1 },
    record.status === 'previewed',
  )

  const mappingKey = JSON.stringify(record.column_mapping ?? {})
  const [draft, setDraft] = useState<MappingDraft>(() => draftFromMapping(record.column_mapping))
  const [templateId, setTemplateId] = useState('')
  const [templateName, setTemplateName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)

  const [appliedInitialTemplate, setAppliedInitialTemplate] = useState<string | null>(null)

  useEffect(() => {
    setDraft(draftFromMapping(record.column_mapping))
    setTemplateId('')
  }, [record.id, mappingKey, record.column_mapping])

  // Template chosen in step 1: prefill the mapping once templates are loaded.
  useEffect(() => {
    if (
      !initialTemplateId ||
      appliedInitialTemplate === initialTemplateId ||
      templates.length === 0
    ) {
      return
    }

    const template = templates.find((item) => item.id === initialTemplateId)

    if (!template) {
      return
    }

    setDraft(draftFromMapping(template.column_mapping))
    setTemplateId(template.id)
    setNotice(`Loaded column mapping from “${template.name}” (chosen at upload).`)
    setAppliedInitialTemplate(initialTemplateId)
  }, [initialTemplateId, templates, appliedInitialTemplate])

  const headers = useMemo(() => {
    const row = firstRow.data?.data[0]
    const fromRow = row ? Object.keys(row.raw_data) : []
    const mappedIndexes = Object.values(mappingFromDraft(draft))
    const mappedMax = mappedIndexes.length > 0 ? Math.max(...mappedIndexes) + 1 : 0
    const count = Math.max(fromRow.length, mappedMax, fromRow.length === 0 ? 5 : 1)

    return Array.from({ length: count }, (_, index) => columnLabel(index, fromRow))
  }, [firstRow.data, draft])

  function updateField(key: (typeof IMPORT_MAPPING_FIELDS)[number]['key'], value: string) {
    setDraft((current) => ({ ...current, [key]: value === '' ? null : Number(value) }))
    setError(null)
  }

  function loadTemplate(id: string) {
    setTemplateId(id)
    const template = templates.find((item) => item.id === id)

    if (!template) {
      return
    }

    setDraft(draftFromMapping(template.column_mapping))
    setError(null)
    setNotice(`Loaded column mapping from “${template.name}”.`)
  }

  async function handleSaveTemplate() {
    setError(null)
    setFieldErrors({})
    setNotice(null)
    const name = templateName.trim()

    if (name === '') {
      setError('Enter a name for the template.')
      return
    }

    const validation = validateMappingDraft(draft)

    if (validation) {
      setError(validation)
      return
    }

    try {
      const saved = await saveTemplate.mutateAsync({
        name,
        mapping: mappingFromDraft(draft),
      })
      setTemplateName('')
      setTemplateId(saved.id)
      setNotice(`Saved template “${saved.name}” for this branch.`)
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not save the template.'))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  async function handleApply() {
    setError(null)
    setFieldErrors({})
    setNotice(null)
    const validation = validateMappingDraft(draft)

    if (validation) {
      setError(validation)
      return
    }

    try {
      const updated = await applyMapping.mutateAsync(mappingFromDraft(draft))
      onContinue(updated)
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Could not apply the column mapping.'))
      setFieldErrors(apiFieldErrors(caught))
    }
  }

  return (
    <section
      aria-labelledby={`${fieldId}-heading`}
      className="space-y-4 rounded-xl border bg-card p-4"
    >
      <div>
        <h2 id={`${fieldId}-heading`} className="text-base font-semibold">
          Column mapping
        </h2>
        <p className="text-xs text-muted-foreground">
          We detected these columns in <strong>{record.original_filename}</strong> (header row{' '}
          {record.header_row ?? '—'}). Adjust any field, then rebuild the preview. Suggested
          mappings are never applied to stock until you approve.
        </p>
      </div>

      {record.mode === 'snapshot' ? (
        <Alert>
          <AlertDescription>{SNAPSHOT_BANNER}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {notice ? (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {templates.length > 0 ? (
        <div className="space-y-1">
          <Label htmlFor={`${fieldId}-template`}>Load a saved template</Label>
          <select
            id={`${fieldId}-template`}
            className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm sm:max-w-sm"
            value={templateId}
            onChange={(event) => loadTemplate(event.target.value)}
          >
            <option value="">Choose a template…</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {firstRow.isPending ? (
        <p className="text-xs text-muted-foreground">Loading detected columns…</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {IMPORT_MAPPING_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={`${fieldId}-${field.key}`} className="text-xs font-medium">
                {field.label}
              </Label>
              <select
                id={`${fieldId}-${field.key}`}
                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
                value={draft[field.key] === null ? '' : String(draft[field.key])}
                onChange={(event) => updateField(field.key, event.target.value)}
              >
                <option value="">Not mapped</option>
                {headers.map((label, index) => (
                  <option key={`${field.key}-${index}`} value={String(index)}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">{field.hint}</p>
              {fieldErrors[field.key] ? (
                <p className="text-xs text-destructive">{fieldErrors[field.key]}</p>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 p-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1">
          <Label htmlFor={`${fieldId}-template-name`} className="text-xs">
            Save this mapping as a template
          </Label>
          <Input
            id={`${fieldId}-template-name`}
            placeholder="e.g. Monthly stock count"
            maxLength={120}
            value={templateName}
            onChange={(event) => setTemplateName(event.target.value)}
          />
          {fieldErrors.name ? <p className="text-xs text-destructive">{fieldErrors.name}</p> : null}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={saveTemplate.isPending}
          onClick={() => void handleSaveTemplate()}
        >
          {saveTemplate.isPending ? 'Saving…' : 'Save template'}
        </Button>
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onBack}>
          Upload a different file
        </Button>
        <Button type="button" disabled={applyMapping.isPending} onClick={() => void handleApply()}>
          {applyMapping.isPending ? 'Building preview…' : 'Apply mapping & preview'}
        </Button>
      </div>
    </section>
  )
}
