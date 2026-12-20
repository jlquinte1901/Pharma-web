import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Search, X } from 'lucide-react'
import { useMedicineSuggestions } from '@/areas/customer/api/useMedicineSuggestions'
import type { MedicineSuggestion } from '@/areas/customer/model/discovery/types'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

type SearchBarProps = {
  initialQuery: string
  strength: string
  form: string
  onSearch: (query: string, filters: { strength: string; form: string }) => void
  onSelectSuggestion: (suggestion: MedicineSuggestion) => void
  onClearStrength: () => void
  onClearForm: () => void
  onQueryEdited: () => void
}

export function SearchBar({
  initialQuery,
  strength,
  form,
  onSearch,
  onSelectSuggestion,
  onClearStrength,
  onClearForm,
  onQueryEdited,
}: SearchBarProps) {
  const listboxId = useId()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [value, setValue] = useState(initialQuery)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [error, setError] = useState<string | null>(null)
  const trimmed = value.trim()
  const suggestions = useMedicineSuggestions(value, open)
  const suggestionItems: MedicineSuggestion[] = suggestions.data ?? []
  const showList = open && trimmed.length >= 2

  useEffect(() => {
    setValue(initialQuery)
  }, [initialQuery])

  useEffect(() => {
    setActiveIndex(-1)
  }, [suggestions.data])

  function choose(suggestion: MedicineSuggestion) {
    setValue(suggestion.generic_name)
    setOpen(false)
    setActiveIndex(-1)
    setError(null)
    onSelectSuggestion(suggestion)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (trimmed.length < 2) {
      setError('Type at least 2 characters to search.')
      return
    }

    setError(null)
    setOpen(false)
    setActiveIndex(-1)
    onSearch(trimmed, { strength, form })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && showList && suggestionItems.length > 0) {
      event.preventDefault()
      setActiveIndex((current) => (current + 1) % suggestionItems.length)
      return
    }

    if (event.key === 'ArrowUp' && showList && suggestionItems.length > 0) {
      event.preventDefault()
      setActiveIndex((current) => (current <= 0 ? suggestionItems.length - 1 : current - 1))
      return
    }

    if (event.key === 'Enter' && showList && activeIndex >= 0 && suggestionItems[activeIndex]) {
      event.preventDefault()
      choose(suggestionItems[activeIndex])
      return
    }

    if (event.key === 'Escape') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  const activeOptionId =
    showList && activeIndex >= 0 && suggestionItems[activeIndex]
      ? `${listboxId}-option-${activeIndex}`
      : undefined

  const hasFilters = strength !== '' || form !== ''

  return (
    <form role="search" className="space-y-2" onSubmit={handleSubmit} noValidate>
      <div className="relative">
        <label htmlFor={`${listboxId}-input`} className="sr-only">
          Search for a medicine
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={inputRef}
            id={`${listboxId}-input`}
            role="combobox"
            aria-expanded={showList}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${listboxId}-error` : undefined}
            autoComplete="off"
            enterKeyHint="search"
            placeholder="Search a medicine, e.g. Paracetamol"
            className="h-12 pr-3 pl-10 text-base shadow-xs sm:text-lg"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setError(null)
              setOpen(true)
              setActiveIndex(-1)

              if (hasFilters) {
                onQueryEdited()
              }
            }}
            onFocus={() => {
              if (trimmed.length >= 2) {
                setOpen(true)
              }
            }}
            onBlur={() => setOpen(false)}
            onKeyDown={handleKeyDown}
          />
        </div>

        {showList ? (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Medicine suggestions"
            className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg"
          >
            {suggestions.isError ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">
                Suggestions are unavailable right now. Press Enter to search anyway.
              </p>
            ) : suggestions.isPending ||
              (suggestions.isFetching && suggestionItems.length === 0) ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">Looking up medicines…</p>
            ) : suggestionItems.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-muted-foreground">
                No medicine names match yet. Press Enter to search anyway.
              </p>
            ) : (
              suggestionItems.map((suggestion, index) => (
                <button
                  key={suggestion.medicine_id}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  className={cn(
                    'flex w-full flex-col items-start gap-1 rounded-md px-2.5 py-2 text-left text-sm',
                    index === activeIndex ? 'bg-muted' : 'hover:bg-muted/60',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(suggestion)}
                >
                  <span className="font-medium">{suggestion.label}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {suggestion.generic_name !== suggestion.label ? (
                      <span>{suggestion.generic_name}</span>
                    ) : null}
                    {suggestion.strength ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                        {suggestion.strength}
                      </span>
                    ) : null}
                    {suggestion.dosage_form ? (
                      <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground/80">
                        {suggestion.dosage_form}
                      </span>
                    ) : null}
                    {suggestion.brands.length > 0 ? (
                      <span className="truncate">· {suggestion.brands.slice(0, 3).join(', ')}</span>
                    ) : null}
                  </span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      {error ? (
        <p id={`${listboxId}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="h-9 px-4">
          <Search aria-hidden="true" />
          Search
        </Button>

        {hasFilters ? (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Active search filters">
            <span className="text-xs text-muted-foreground">Filtered by:</span>
            {strength ? (
              <button
                type="button"
                aria-label={`Remove strength filter ${strength}`}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/20"
                onClick={onClearStrength}
              >
                {strength}
                <X aria-hidden="true" className="size-3" />
              </button>
            ) : null}
            {form ? (
              <button
                type="button"
                aria-label={`Remove form filter ${form}`}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted/70"
                onClick={onClearForm}
              >
                {form}
                <X aria-hidden="true" className="size-3" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </form>
  )
}
