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
            className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-5 -translate-y-1/2 text-slate-400"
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
            placeholder="Search medicine"
            className="h-12 rounded-full border-slate-200 bg-white pr-24 pl-11 text-base shadow-sm placeholder:text-slate-400 focus-visible:border-primary/50 focus-visible:ring-primary/20 sm:text-[15px]"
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
          <Button
            type="submit"
            size="sm"
            className="absolute top-1/2 right-1.5 h-9 -translate-y-1/2 rounded-full px-3.5 shadow-sm"
          >
            <Search aria-hidden="true" />
            Search
          </Button>
        </div>

        {showList ? (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Medicine suggestions"
            className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 text-popover-foreground shadow-2xl"
          >
            {suggestions.isError ? (
              <p className="px-3 py-2.5 text-xs text-muted-foreground">
                Suggestions are unavailable right now. Press Enter to search anyway.
              </p>
            ) : suggestions.isPending ||
              (suggestions.isFetching && suggestionItems.length === 0) ? (
              <p className="px-3 py-2.5 text-xs text-muted-foreground">Looking up medicines…</p>
            ) : suggestionItems.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-muted-foreground">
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
                    'flex min-h-11 w-full flex-col items-start gap-1 rounded-xl px-3 py-2 text-left text-sm transition-colors',
                    index === activeIndex ? 'bg-slate-100' : 'hover:bg-slate-50',
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(suggestion)}
                >
                  <span className="font-semibold text-slate-900">{suggestion.label}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    {suggestion.generic_name !== suggestion.label ? (
                      <span>{suggestion.generic_name}</span>
                    ) : null}
                    {suggestion.strength ? (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                        {suggestion.strength}
                      </span>
                    ) : null}
                    {suggestion.dosage_form ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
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
        <p id={`${listboxId}-error`} role="alert" className="px-1 text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {hasFilters ? (
        <div
          className="flex flex-wrap items-center gap-1.5 px-1"
          aria-label="Active search filters"
        >
          <span className="text-[11px] font-medium text-slate-500">Filtered by</span>
          {strength ? (
            <button
              type="button"
              aria-label={`Remove strength filter ${strength}`}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-primary/10 px-2.5 text-xs font-semibold text-primary hover:bg-primary/15"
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
              className="inline-flex h-7 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              onClick={onClearForm}
            >
              {form}
              <X aria-hidden="true" className="size-3" />
            </button>
          ) : null}
        </div>
      ) : null}
    </form>
  )
}
