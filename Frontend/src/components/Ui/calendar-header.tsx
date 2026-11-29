"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import type { CalendarViewMode } from "../../lib/tasks"
import { CustomSelect, type SelectOption } from "./custom-select"

const VIEW_OPTIONS: SelectOption<CalendarViewMode>[] = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
]

export function CalendarHeader({
  rangeLabel,
  view,
  onViewChange,
  onPrev,
  onNext,
  onToday,
}: {
  rangeLabel: string
  view: CalendarViewMode
  onViewChange: (view: CalendarViewMode) => void
  onPrev: () => void
  onNext: () => void
  onToday: () => void
}) {
  return (
    <header className="workspace-page-heading flex flex-wrap items-center justify-between gap-3">
      <div className="w-full min-w-0 md:w-auto">
        <h1 className="app-section-title app-page-title">Calendar</h1>
        <p className="app-section-subtitle" aria-live="polite">{rangeLabel}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span id="calendar-view-label" className="sr-only">Calendar view</span>
        <div className="w-[120px]">
          <CustomSelect
            value={view}
            options={VIEW_OPTIONS}
            onChange={onViewChange}
            labelId="calendar-view-label"
            className="bg-canvas font-medium text-primary"
          />
        </div>
        <div className="flex items-center overflow-hidden rounded-md border border-soft bg-canvas">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="flex h-[34px] w-9 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="h-[34px] border-x border-soft px-3 text-sm font-medium text-primary transition-colors hover:bg-muted"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="flex h-[34px] w-9 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  )
}
