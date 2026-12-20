import { Plus, Trash2 } from 'lucide-react'
import { WEEKDAY_LABELS, type WeekHours } from '@/areas/portal/model/branch/hours'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'

type HoursEditorProps = {
  value: WeekHours
  onChange: (next: WeekHours) => void
  errors?: Record<string, string>
  disabled?: boolean
}

export function HoursEditor({ value, onChange, errors = {}, disabled = false }: HoursEditorProps) {
  function updateDay(day: number, updater: (current: WeekHours[number]) => WeekHours[number]) {
    onChange({ ...value, [day]: updater(value[day]) })
  }

  return (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5, 6, 7].map((day) => {
        const dayHours = value[day]
        const label = WEEKDAY_LABELS[day]

        return (
          <div key={day} className="rounded-lg border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{label}</span>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={dayHours.isClosed}
                  disabled={disabled}
                  onChange={(event) =>
                    updateDay(day, (current) => ({
                      isClosed: event.target.checked,
                      shifts:
                        event.target.checked || current.shifts.length > 0
                          ? current.shifts
                          : [{ opens_at: '08:00', closes_at: '18:00' }],
                    }))
                  }
                />
                Closed
              </label>
            </div>

            {!dayHours.isClosed ? (
              <div className="mt-3 space-y-2">
                {dayHours.shifts.map((shift, index) => (
                  <div key={`${day}-${index}`} className="flex flex-wrap items-end gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`opens-${day}-${index}`} className="text-xs">
                        Opens
                      </Label>
                      <Input
                        id={`opens-${day}-${index}`}
                        type="time"
                        className="w-32"
                        disabled={disabled}
                        value={shift.opens_at}
                        onChange={(event) =>
                          updateDay(day, (current) => ({
                            ...current,
                            shifts: current.shifts.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, opens_at: event.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`closes-${day}-${index}`} className="text-xs">
                        Closes
                      </Label>
                      <Input
                        id={`closes-${day}-${index}`}
                        type="time"
                        className="w-32"
                        disabled={disabled}
                        value={shift.closes_at}
                        onChange={(event) =>
                          updateDay(day, (current) => ({
                            ...current,
                            shifts: current.shifts.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, closes_at: event.target.value }
                                : item,
                            ),
                          }))
                        }
                      />
                    </div>
                    {dayHours.shifts.length > 1 ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`Remove ${label} shift ${index + 1}`}
                        disabled={disabled}
                        onClick={() =>
                          updateDay(day, (current) => ({
                            ...current,
                            shifts: current.shifts.filter((_, itemIndex) => itemIndex !== index),
                          }))
                        }
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    ) : null}
                    {errors[`${day}.${index}.closes_at`] ? (
                      <p className="w-full text-xs text-destructive">
                        {errors[`${day}.${index}.closes_at`]}
                      </p>
                    ) : null}
                    {errors[`${day}.${index}.time`] ? (
                      <p className="w-full text-xs text-destructive">
                        {errors[`${day}.${index}.time`]}
                      </p>
                    ) : null}
                  </div>
                ))}

                {errors[`${day}.empty`] ? (
                  <p className="text-xs text-destructive">{errors[`${day}.empty`]}</p>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() =>
                    updateDay(day, (current) => ({
                      ...current,
                      shifts: [
                        ...current.shifts,
                        {
                          opens_at: '13:00',
                          closes_at: '17:00',
                        },
                      ],
                    }))
                  }
                >
                  <Plus aria-hidden="true" />
                  Add split shift
                </Button>
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
