import { addMonths, addYears, format, setMonth } from "date-fns"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"

const MONTHS = Array.from({ length: 12 }, (_, month) => new Date(2024, month, 1))
const YEAR_RADIUS = 12

function CalendarStepButton({ direction, label, onClick }: {
  direction: "previous" | "next"
  label: string
  onClick: () => void
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight
  return (
    <button type="button" aria-label={label} className="calendar-step" onClick={onClick}>
      <Icon size={16} aria-hidden />
    </button>
  )
}

export function CalendarPeriodControls({ date, onChange }: {
  date: Date
  onChange: (date: Date) => void
}) {
  const year = date.getFullYear()
  const years = Array.from({ length: 2 * YEAR_RADIUS + 1 }, (_, offset) => year - YEAR_RADIUS + offset)

  return (
    <div className="calendar-periods">
      <div className="calendar-period">
        <CalendarStepButton direction="previous" label="Previous month" onClick={() => onChange(addMonths(date, -1))} />
        <div className="calendar-period-select">
          <select aria-label="Month" value={date.getMonth()} onChange={(event) => onChange(setMonth(date, Number(event.target.value)))}>
            {MONTHS.map((month, index) => (
              <option key={index} value={index} label={format(month, "MMM")}>{format(month, "MMMM")}</option>
            ))}
          </select>
          <ChevronDown size={12} aria-hidden />
        </div>
        <CalendarStepButton direction="next" label="Next month" onClick={() => onChange(addMonths(date, 1))} />
      </div>
      <div className="calendar-period">
        <CalendarStepButton direction="previous" label="Previous year" onClick={() => onChange(addYears(date, -1))} />
        <div className="calendar-period-select">
          <select aria-label="Year" value={year} onChange={(event) => onChange(addYears(date, Number(event.target.value) - year))}>
            {years.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <ChevronDown size={12} aria-hidden />
        </div>
        <CalendarStepButton direction="next" label="Next year" onClick={() => onChange(addYears(date, 1))} />
      </div>
    </div>
  )
}
