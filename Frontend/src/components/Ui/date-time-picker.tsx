import { useCallback, useEffect, useId, useRef, useState } from "react"
import { format, isAfter, isBefore, isValid, parse, startOfDay, startOfMonth } from "date-fns"
import { CalendarDays, ChevronDown, Clock, X } from "lucide-react"
import { CalendarPeriodControls } from "./calendar-controls"
import { CalendarDateGrid } from "./calendar-date-grid"
import { AnchoredPopover } from "./popup"

// Value formats match the native datetime-local / date inputs.
const DATETIME_FORMAT = "yyyy-MM-dd'T'HH:mm"
const DATE_FORMAT = "yyyy-MM-dd"
const HOURS = Array.from({ length: 12 }, (_, i) => i + 1)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)

interface DateTimePickerProps {
  value: string
  onChange: (value: string) => void
  labelId?: string
  placeholder?: string
  minValue?: string
  maxValue?: string
  rangeStart?: string
  defaultHour?: number
  mode?: "datetime" | "date"
  clearable?: boolean
  className?: string
  triggerClassName?: string
  displayFormat?: string
  showChevron?: boolean
}

function parseValue(value: string, valueFormat: string): Date | null {
  if (!value) return null
  const d = parse(value, valueFormat, new Date())
  return isValid(d) ? d : null
}

export function DateTimePicker({
  value,
  onChange,
  labelId,
  placeholder,
  minValue,
  maxValue,
  rangeStart,
  defaultHour = 9,
  mode = "datetime",
  clearable = true,
  className = "",
  triggerClassName = "",
  displayFormat = "EEE, MMM d, yyyy",
  showChevron = false,
}: DateTimePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dialogId = useId()
  const [open, setOpen] = useState(false)

  const dateOnly = mode === "date"
  const valueFormat = dateOnly ? DATE_FORMAT : DATETIME_FORMAT
  const selected = parseValue(value, valueFormat)
  const minDate = parseValue(minValue ?? "", valueFormat)
  const maxDate = parseValue(maxValue ?? "", valueFormat)
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(selected ?? new Date()))
  const [draft, setDraft] = useState<Date | null>(selected)

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => dialogRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [open])

  const close = useCallback(() => setOpen(false), [])

  function togglePicker() {
    if (!open) {
      setDraft(selected)
      setViewMonth(startOfMonth(selected ?? minDate ?? new Date()))
    }
    setOpen(!open)
  }

  function dismiss() {
    close()
    triggerRef.current?.focus()
  }

  function isDisabledDay(day: Date) {
    if (minDate && isBefore(day, startOfDay(minDate))) return true
    if (maxDate && isAfter(startOfDay(day), startOfDay(maxDate))) return true
    return false
  }

  const hour24 = draft?.getHours() ?? defaultHour
  const minute = draft?.getMinutes() ?? 0
  const isPM = hour24 >= 12
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  const minuteOptions = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)

  const withTime = (base: Date, h: number, m: number) => {
    const d = new Date(base)
    d.setHours(h, m, 0, 0)
    return d
  }

  const pickDay = (day: Date) => {
    if (dateOnly) {
      onChange(format(day, DATE_FORMAT))
      dismiss()
      return
    }
    setDraft(withTime(day, hour24, minute))
    setViewMonth(startOfMonth(day))
  }
  const setHour12 = (h: number) => setDraft(withTime(draft ?? startOfDay(new Date()), (h % 12) + (isPM ? 12 : 0), minute))
  const setMinute = (m: number) => setDraft(withTime(draft ?? startOfDay(new Date()), hour24, m))
  const setMeridiem = (pm: boolean) => {
    if (pm === isPM) return
    setDraft(withTime(draft ?? startOfDay(new Date()), (hour24 % 12) + (pm ? 12 : 0), minute))
  }

  const commit = () => {
    onChange(draft ? format(draft, valueFormat) : "")
    dismiss()
  }

  const clear = () => {
    onChange("")
    dismiss()
  }

  const jumpToNow = () => {
    const now = new Date()
    if (dateOnly) {
      if (!isDisabledDay(now)) pickDay(now)
      return
    }
    const rounded = withTime(now, now.getHours(), Math.ceil(now.getMinutes() / 5) * 5 % 60)
    if (now.getMinutes() > 55) rounded.setHours(rounded.getHours() + 1)
    setDraft(rounded)
    setViewMonth(startOfMonth(rounded))
  }

  const draftTooEarly = !!(draft && minDate && isBefore(draft, minDate))
  const draftTooLate = !!(draft && maxDate && isAfter(draft, maxDate))
  const draftInvalid = draftTooEarly || draftTooLate

  return (
    <>
      <div className={`relative ${className}`}>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={dialogId}
          aria-labelledby={labelId}
          onClick={togglePicker}
          className={`calendar-trigger flex h-9 w-full items-center gap-2.5 border border-soft bg-background px-3 ${clearable ? "pr-9" : "pr-3"} text-left text-sm transition hover:bg-muted/60 ${triggerClassName}`}
        >
          <CalendarDays size={16} aria-hidden className="shrink-0 text-steel" />
          {selected ? (
            <span className="flex min-w-0 items-center gap-2 truncate text-foreground">
              <span>{format(selected, displayFormat)}</span>
              {!dateOnly && (
                <>
                  <span aria-hidden className="h-3.5 w-px bg-border" />
                  <span className="text-muted-foreground">{format(selected, "h:mm a")}</span>
                </>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder ?? (dateOnly ? "Pick a date" : "Pick date & time")}</span>
          )}
          {showChevron && (
            <ChevronDown
              size={14}
              aria-hidden
              className={`ml-auto shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
            />
          )}
        </button>
        {selected && clearable && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear date"
            className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <AnchoredPopover open={open} anchorRef={triggerRef} onClose={close} id={dialogId} className="calendar-picker" fitViewport>
        <div
          ref={dialogRef}
          role="dialog"
          aria-label={dateOnly ? "Choose date" : "Choose date and time"}
          className="outline-none"
          tabIndex={-1}
        >
          <CalendarPeriodControls date={viewMonth} onChange={setViewMonth} />
          <span className="sr-only" aria-live="polite">{format(viewMonth, "MMMM yyyy")}</span>
          <CalendarDateGrid
            month={viewMonth}
            selected={dateOnly ? selected : draft}
            rangeStart={parseValue(rangeStart ?? "", valueFormat)}
            isDisabled={isDisabledDay}
            onSelect={pickDay}
          />

          {!dateOnly && (
            <div className="calendar-time-options">
              <div className="flex items-stretch gap-2">
                <Clock size={14} aria-hidden className="mt-1.5 shrink-0 text-muted-foreground" />
                <TimeColumn label="Hour" options={HOURS} value={hour12} onSelect={setHour12} render={(h) => String(h)} />
                <TimeColumn label="Minute" options={minuteOptions} value={minute} onSelect={setMinute} render={(m) => String(m).padStart(2, "0")} />
                <div role="radiogroup" aria-label="AM or PM" className="flex w-12 flex-col">
                  {[false, true].map((pm) => (
                    <button
                      key={pm ? "pm" : "am"}
                      type="button"
                      role="radio"
                      aria-checked={isPM === pm}
                      onClick={() => setMeridiem(pm)}
                      className="flex-1 text-xs font-medium"
                    >
                      {pm ? "PM" : "AM"}
                    </button>
                  ))}
                </div>
              </div>
              {draftInvalid && (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {draftTooEarly ? "Must be after the start date." : "Must be before the latest allowed date."}
                </p>
              )}
            </div>
          )}

          <div className="calendar-picker-actions">
            {clearable && (
              <button
                type="button"
                onClick={dateOnly ? clear : () => setDraft(null)}
                className="calendar-action"
              >
                Clear
              </button>
            )}
            <button type="button" onClick={jumpToNow} className="calendar-action">
              {dateOnly ? "Today" : "Now"}
            </button>
            {!dateOnly && (
              <div className="ml-auto flex items-center gap-1">
                <button type="button" className="calendar-action" onClick={dismiss}>Cancel</button>
                <button type="button" className="calendar-action calendar-action--confirm" onClick={commit} disabled={draftInvalid}>
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      </AnchoredPopover>
    </>
  )
}

interface TimeColumnProps {
  label: string
  options: number[]
  value: number
  onSelect: (value: number) => void
  render: (value: number) => string
}

function TimeColumn({ label, options, value, onSelect, render }: TimeColumnProps) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLElement>('[aria-checked="true"]')
    if (list && active) list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.offsetHeight / 2
  }, [value])

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-label={label}
      className="relative flex h-[4.75rem] flex-1 snap-y flex-col overflow-y-auto no-scrollbar"
    >
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          role="radio"
          aria-checked={opt === value}
          onClick={() => onSelect(opt)}
          className="shrink-0 snap-center py-0.5 text-xs tabular-nums"
        >
          {render(opt)}
        </button>
      ))}
    </div>
  )
}
