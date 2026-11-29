"use client"

import { useMemo } from "react"
import { CALENDAR_WEEKDAYS, getCalendarMonthDays } from "../../lib/calendar"
import { getTasksForDate, useCalendarTasks, type Task } from "../../lib/tasks"
import { DayCell } from "./day-cell"

export function MonthGrid({
  monthAnchor,
  onSelectTask,
  onMore,
}: {
  monthAnchor: Date
  onSelectTask: (task: Task) => void
  onMore: (date: Date, tasks: Task[]) => void
}) {
  const allTasks = useCalendarTasks()

  const days = useMemo(() => getCalendarMonthDays(monthAnchor), [monthAnchor])
  const weeks = days.length / 7

  return (
    <div className="calendar-surface flex min-h-0 flex-1 flex-col overflow-hidden border-b border-soft bg-card">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="sticky top-0 z-10 grid shrink-0 grid-cols-7 border-b border-soft bg-canvas">
          {CALENDAR_WEEKDAYS.map((label) => (
            <div key={label} className="px-3 py-2 text-left text-sm font-bold text-muted-foreground font-inter!">
              {label}
            </div>
          ))}
        </div>
        <div
          className="calendar-month-grid grid flex-1 grid-cols-7"
          style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))`, minHeight: 128 * weeks }}
        >
          {days.map((day) => (
            <DayCell
              key={day.toISOString()}
              date={day}
              monthAnchor={monthAnchor}
              tasks={getTasksForDate(allTasks, day)}
              onSelectTask={onSelectTask}
              onMore={onMore}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
