"use client"

import { useId, useRef, type ReactNode } from "react"
import { useSelector } from "react-redux"
import { format, isSameDay, isValid } from "date-fns"
import { Check, Clock3, FolderOpen, Pencil, Timer } from "lucide-react"
import { useTaskFocusSessions, type TaskFocusSession } from "../../hooks/use-task-focus-sessions"
import { getPriorityVisual, getWorkspaceVisual, STATUS_CONFIG, useWorkspaceMap, type Task } from "../../lib/tasks"
import { formatCompact } from "../../lib/time"
import { selectTimer, taskSpentSeconds, type TasksRootState } from "../../store/slices/taskSlice"
import { Button } from "./button"
import { Progress } from "./progress"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "./sheet"
import "./task-detail-sheet.css"

function TaskDate({ value, fallback }: { value: number | null; fallback?: string }) {
  const date = value == null ? null : new Date(value)
  return date && isValid(date) ? (
    <time dateTime={date.toISOString()}>{format(date, "MMM d, yyyy · h:mm a")}</time>
  ) : <span className="task-detail-muted">{fallback}</span>
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="task-detail-property">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function SessionTimeline({ sessions, now }: { sessions: TaskFocusSession[]; now: number }) {
  return (
    <ol className="task-session-list" aria-label="Focus session history">
      {sessions.map((session) => {
        const start = new Date(session.startedAt)
        const end = session.endedAt == null ? null : new Date(session.endedAt)
        const seconds = end
          ? session.committedSeconds
          : Math.max(session.committedSeconds, Math.floor((now - session.startedAt) / 1000))
        const Icon = end ? Check : Timer

        return (
          <li key={session.id} className="task-session-row" data-running={!end || undefined}>
            <span className="task-session-marker" aria-hidden="true"><Icon size={14} /></span>
            <div className="task-session-entry">
              <span className="task-session-date">{format(start, "EEE, MMM d, yyyy")}</span>
              <p className="task-session-time">
                <time dateTime={start.toISOString()}>{format(start, "h:mm a")}</time>
                {end ? (
                  <>
                    {" – "}
                    <time dateTime={end.toISOString()}>
                      {format(end, isSameDay(start, end) ? "h:mm a" : "MMM d, yyyy · h:mm a")}
                    </time>
                  </>
                ) : <span className="task-session-running"> · In progress</span>}
              </p>
            </div>
            <span className="task-session-duration">{formatCompact(seconds)}</span>
          </li>
        )
      })}
    </ol>
  )
}

export function TaskDetailSheet({
  task,
  open,
  onOpenChange,
  onEdit,
}: {
  task: Task | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit?: (task: Task) => void
}) {
  const id = useId()
  const editRequested = useRef(false)
  const workspaces = useWorkspaceMap()
  const history = useTaskFocusSessions(task?.id, open)
  const taskTimer = useSelector((state: TasksRootState) => {
    const timer = selectTimer(state)
    return open && timer.taskId === task?.id ? timer : null
  })

  if (!task) return null

  const workspace = getWorkspaceVisual(workspaces.get(task.workspaceId))
  const status = STATUS_CONFIG[task.status]
  const priority = getPriorityVisual(task.priority)
  const planned = task.plannedDurationSeconds
  const spent = taskTimer ? taskSpentSeconds(task, taskTimer) : task.actualDurationSeconds
  const percent = planned > 0 ? spent / planned * 100 : 0
  const sessions = history.data
  const now = taskTimer?.now || history.dataUpdatedAt
  const description = task.description?.trim()

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen && editRequested.current) {
          editRequested.current = false
          onEdit?.(task)
        }
      }}
    >
      <SheetContent side="right" className="task-detail-sheet">
        <SheetHeader className="task-detail-header">
          <SheetTitle className="task-detail-title">{task.title}</SheetTitle>
          <SheetDescription className="task-detail-workspace">
            <span aria-hidden="true" className="task-detail-workspace-icon" style={workspace.chipStyle}>
              <FolderOpen size={13} />
            </span>
            {workspace.label}
          </SheetDescription>
        </SheetHeader>

        <div className="task-detail-body" role="region" aria-label="Task details" tabIndex={0}>
          <ul className="task-detail-summary" aria-label="Task summary">
            <li className="task-detail-chip task-detail-status" data-status={task.status}>
              <span className="task-detail-status-dot" aria-hidden="true" />
              {status.label}
            </li>
            <li className="task-detail-chip" style={priority.chipStyle}>{priority.label} priority</li>
            <li className="task-detail-chip"><Clock3 size={13} aria-hidden="true" />{formatCompact(spent)} tracked</li>
            {planned > 0 && <li className="task-detail-chip">{formatCompact(planned)} planned</li>}
          </ul>

          <section aria-labelledby={`${id}-details`}>
            <h3 id={`${id}-details`} className="app-section-title">Details</h3>
            <dl className="task-detail-properties">
              <DetailRow label="Scheduled start"><TaskDate value={task.startDate} fallback="Not scheduled" /></DetailRow>
              <DetailRow label="Deadline"><TaskDate value={task.deadlineDate} fallback="No deadline" /></DetailRow>
              {task.startedAt != null && <DetailRow label="First started"><TaskDate value={task.startedAt} /></DetailRow>}
              {task.completedAt != null && <DetailRow label="Completed"><TaskDate value={task.completedAt} /></DetailRow>}
            </dl>
            {description && <p className="task-detail-description"><span className="sr-only">Description </span>{description}</p>}
          </section>

          {planned > 0 && (
            <section className="task-detail-tracking" aria-labelledby={`${id}-tracking`}>
              <div className="task-detail-section-heading">
                <h3 id={`${id}-tracking`} className="app-section-title">Time tracking</h3>
                <span className="task-detail-muted">{Math.round(percent)}% of plan</span>
              </div>
              <Progress value={percent} label="Planned task time used" />
            </section>
          )}

          <section aria-labelledby={`${id}-history`} aria-busy={history.isFetching}>
            <div className="task-detail-section-heading">
              <h3 id={`${id}-history`} className="app-section-title">Focus sessions</h3>
              {sessions && <span className="task-detail-muted">{sessions.length} {sessions.length === 1 ? "session" : "sessions"}</span>}
            </div>
            {history.isError && (
              <div className="task-session-state task-session-error">
                <p role="alert">{sessions ? "Couldn’t refresh focus sessions." : "Couldn’t load focus sessions."}</p>
                <Button variant="outline" size="sm" disabled={history.isFetching} onClick={() => void history.refetch()}>Retry</Button>
              </div>
            )}
            {!sessions && !history.isError && <p className="task-session-state" role="status">Loading focus sessions…</p>}
            {sessions && sessions.length === 0 && !history.isError && <p className="task-session-state">No focus sessions recorded.</p>}
            {sessions && sessions.length > 0 && <SessionTimeline sessions={sessions} now={now} />}
          </section>
        </div>

        <SheetFooter className="task-detail-footer">
          <p className="task-detail-muted"><span>Created </span><TaskDate value={task.createdAt} fallback="—" /></p>
          {onEdit && (
            <Button size="lg" onClick={() => {
              editRequested.current = true
              onOpenChange(false)
            }}>
              <Pencil size={14} aria-hidden="true" />Edit task
            </Button>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
