import { addMonths, format } from "date-fns"
import { ChevronLeft, ChevronRight } from "lucide-react"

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
  return (
    <div className="calendar-period">
      <CalendarStepButton direction="previous" label="Previous month" onClick={() => onChange(addMonths(date, -1))} />
      <span aria-live="polite" className="calendar-period-label">{format(date, "MMMM yyyy")}</span>
      <CalendarStepButton direction="next" label="Next month" onClick={() => onChange(addMonths(date, 1))} />
    </div>
  )
}
