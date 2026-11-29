"use client"

import { addDays, addMonths, addWeeks, format } from "date-fns"
import { useState } from "react"
import { CalendarHeader } from "./calendar-header"
import { MonthGrid } from "./month-grid"
import { PixelDivider } from "./pixel-divider"
import { MobileAgenda } from "./mobile-agenda"
import { WeekView } from "./week-view"
import { DayView } from "./day-view"
import { TaskDetailSheet } from "./task-detail-sheet"
import { DayTasksSheet } from "./day-tasks-sheet"
import { TaskModal } from "./task-modal"
import { formatWeekRange, useCalendarTasks, type CalendarViewMode, type Task } from "../../lib/tasks"
import { isLocked } from "../../store/slices/taskSlice"

export function CalendarView() {
  const [view, setView] = useState<CalendarViewMode>("month")
  const [anchor, setAnchor] = useState(() => new Date())
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [taskSheetOpen, setTaskSheetOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [dayView, setDayView] = useState<{ date: Date; tasks: Task[] } | null>(null)
  const [daySheetOpen, setDaySheetOpen] = useState(false)
  const tasks = useCalendarTasks()
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null

  function handleSelectTask(task: Task) {
    setSelectedTaskId(task.id)
    setTaskSheetOpen(true)
  }

  function handleMore(date: Date, tasks: Task[]) {
    setDayView({ date, tasks })
    setDaySheetOpen(true)
  }

  function step(direction: -1 | 1) {
    setAnchor((date) => {
      if (view === "month") return addMonths(date, direction)
      if (view === "week") return addWeeks(date, direction)
      return addDays(date, direction)
    })
  }

  const rangeLabel =
    view === "month"
      ? format(anchor, "MMM yyyy")
      : view === "week"
        ? formatWeekRange(anchor)
        : format(anchor, "EEE, MMM d")

  return (
    <div className="dashboard-joined dashboard-calendar flex min-h-0 flex-1 flex-col">
      <CalendarHeader
        rangeLabel={rangeLabel}
        view={view}
        onViewChange={setView}
        onPrev={() => step(-1)}
        onNext={() => step(1)}
        onToday={() => setAnchor(new Date())}
      />
      <PixelDivider />

      {view === "month" && (
        <>
          <div className="hidden min-h-0 flex-1 sm:flex">
            <MonthGrid monthAnchor={anchor} onSelectTask={handleSelectTask} onMore={handleMore} />
          </div>
          <div className="flex min-h-0 flex-1 sm:hidden">
            <MobileAgenda monthAnchor={anchor} onSelectTask={handleSelectTask} />
          </div>
        </>
      )}
      {view === "week" && <WeekView anchor={anchor} onSelectTask={handleSelectTask} />}
      {view === "day" && <DayView anchor={anchor} onSelectTask={handleSelectTask} />}

      <TaskDetailSheet
        task={selectedTask}
        open={taskSheetOpen && selectedTask !== null}
        onOpenChange={setTaskSheetOpen}
        onEdit={selectedTask && !isLocked(selectedTask.status) ? setEditingTask : undefined}
      />
      {editingTask && (
        <TaskModal
          task={editingTask}
          createInStatus={editingTask.status}
          createInWorkspaceId={editingTask.workspaceId}
          onClose={() => setEditingTask(null)}
        />
      )}
      <DayTasksSheet
        date={dayView?.date ?? null}
        tasks={dayView?.tasks ?? []}
        open={daySheetOpen}
        onOpenChange={setDaySheetOpen}
        onSelectTask={(task) => {
          setDaySheetOpen(false)
          handleSelectTask(task)
        }}
      />
    </div>
  )
}
