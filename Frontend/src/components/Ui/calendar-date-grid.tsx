import { format, isSameDay, isSameMonth, isToday, startOfDay } from "date-fns"
import { CALENDAR_WEEKDAYS, getCalendarMonthDays } from "../../lib/calendar"

export function CalendarDateGrid({
  month,
  selected,
  rangeStart,
  isDisabled,
  onSelect,
}: {
  month: Date
  selected: Date | null
  rangeStart?: Date | null
  isDisabled?: (date: Date) => boolean
  onSelect: (date: Date) => void
}) {
  const start = rangeStart ? startOfDay(rangeStart) : null
  const end = selected ? startOfDay(selected) : null
  const showRange = start && end && start < end

  return (
    <div className="calendar-date-grid">
      <div className="calendar-date-grid-weekdays" aria-hidden="true">
        {CALENDAR_WEEKDAYS.map((label) => <span key={label}>{label.charAt(0)}</span>)}
      </div>
      <div className="calendar-date-grid-days">
        {getCalendarMonthDays(month).map((day) => {
          const isSelected = !!selected && isSameDay(day, selected)
          const isRangeStart = !!showRange && isSameDay(day, start)
          const inRange = !!showRange && start < day && day < end

          return (
            <button
              key={day.toISOString()}
              type="button"
              className="calendar-date"
              disabled={isDisabled?.(day)}
              aria-current={isToday(day) ? "date" : undefined}
              aria-pressed={isSelected}
              aria-label={`${format(day, "EEEE, MMMM d, yyyy")}${isRangeStart ? ", start date" : ""}`}
              data-outside={!isSameMonth(day, month) || undefined}
              data-range={isRangeStart ? "start" : inRange ? "interior" : undefined}
              onClick={() => onSelect(day)}
            >
              <span className="calendar-date-number">{format(day, "d")}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
