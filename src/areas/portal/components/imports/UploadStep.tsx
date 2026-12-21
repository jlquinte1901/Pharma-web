import { useId, useRef, useState, type FormEvent } from 'react'
import { FileSpreadsheet, Upload } from 'lucide-react'
import {
  MODE_OPTIONS,
  SNAPSHOT_BANNER,
  UPLOAD_ALLOWED_EXTENSIONS,
  formatBytes,
  validateUploadFile,
} from '@/areas/portal/model/imports/helpers'
import type { ImportMode, ImportTemplate } from '@/areas/portal/model/imports/types'
import { cn } from '@/shared/lib/utils'
import { Alert, AlertDescription } from '@/shared/ui/alert'
import { Button } from '@/shared/ui/button'

type UploadStepProps = {
  branchName: string
  templates: ImportTemplate[]
  uploading: boolean
  serverError: string | null
  onUpload: (input: { file: File; mode: ImportMode; templateId: string | null }) => void
}

export function UploadStep({
  branchName,
  templates,
  uploading,
  serverError,
  onUpload,
}: UploadStepProps) {
  const fieldId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<ImportMode>('snapshot')
  const [file, setFile] = useState<File | null>(null)
  const [clientError, setClientError] = useState<string | null>(null)
  const [templateId, setTemplateId] = useState('')
  const [dragging, setDragging] = useState(false)

  function selectFile(next: File | null) {
    if (!next) {
      setFile(null)
      return
    }

    const validation = validateUploadFile(next)

    if (validation) {
      setFile(null)
      setClientError(validation)
      return
    }

    setClientError(null)
    setFile(next)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validation = validateUploadFile(file)

    if (validation || !file) {
      setClientError(validation ?? 'Choose a file to import.')
      return
    }

    setClientError(null)
    onUpload({ file, mode, templateId: templateId || null })
  }

  return (
    <form className="space-y-5 rounded-xl border bg-card p-4" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 className="text-base font-semibold">Upload a stock file for {branchName}</h2>
        <p className="text-xs text-muted-foreground">
          Files are parsed and previewed first. Nothing changes in inventory until you approve.
        </p>
      </div>

      {serverError ? (
        <Alert variant="destructive">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      ) : null}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Import mode</legend>
        <div className="grid gap-2 md:grid-cols-2">
          {MODE_OPTIONS.map((option) => (
            <label
              key={option.value}
              aria-label={option.label}
              className={cn(
                'flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm',
                mode === option.value ? 'border-primary bg-primary/5' : 'hover:bg-muted/40',
              )}
            >
              <input
                type="radio"
                name={`${fieldId}-mode`}
                value={option.value}
                checked={mode === option.value}
                disabled={uploading}
                className="mt-1"
                onChange={() => setMode(option.value)}
              />
              <span>
                <span className="block font-medium">{option.label}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
        {mode === 'snapshot' ? (
          <Alert>
            <AlertDescription>{SNAPSHOT_BANNER}</AlertDescription>
          </Alert>
        ) : null}
      </fieldset>

      <div className="space-y-1.5">
        <span className="text-sm font-medium">Stock file</span>
        <button
          type="button"
          disabled={uploading}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            selectFile(event.dataTransfer.files[0] ?? null)
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60',
            dragging ? 'border-primary bg-primary/5' : 'bg-muted/20 hover:bg-muted/40',
          )}
        >
          <FileSpreadsheet aria-hidden="true" className="size-6 text-primary" />
          <span className="text-sm font-medium">
            Drag and drop a file here, or click to choose a file
          </span>
          <span className="text-xs text-muted-foreground">
            {UPLOAD_ALLOWED_EXTENSIONS.map((extension) => `.${extension}`).join(', ')} · up to 10 MB
          </span>
        </button>
        <input
          ref={fileInputRef}
          id={`${fieldId}-file`}
          type="file"
          accept=".csv,.xlsx,.ods"
          aria-label="Stock file"
          className="sr-only"
          tabIndex={-1}
          disabled={uploading}
          onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
        />
        {file ? (
          <p className="text-xs text-muted-foreground">
            Selected: <span className="font-medium text-foreground">{file.name}</span> ·{' '}
            {formatBytes(file.size)}
          </p>
        ) : null}
        {clientError ? (
          <p role="alert" className="text-xs text-destructive">
            {clientError}
          </p>
        ) : null}
      </div>

      <div className="space-y-1">
        <label htmlFor={`${fieldId}-template`} className="text-sm font-medium">
          Saved mapping template (optional)
        </label>
        {templates.length > 0 ? (
          <>
            <select
              id={`${fieldId}-template`}
              className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
              value={templateId}
              disabled={uploading}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              <option value="">Use detected column mapping</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              The selected template mapping is applied automatically after the file is parsed.
            </p>
          </>
        ) : (
          <p className="text-xs text-muted-foreground">
            No saved templates for this branch yet. You can save one while reviewing the column
            mapping.
          </p>
        )}
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={uploading}>
          <Upload aria-hidden="true" />
          {uploading ? 'Uploading…' : 'Upload and parse'}
        </Button>
      </div>
    </form>
  )
}
