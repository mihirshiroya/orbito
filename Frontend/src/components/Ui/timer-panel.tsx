
"use client"

import {
  Play,
  CheckCircle2,
  Folder,
  Pause,
} from "lucide-react"

import { TimerRobot } from "./timer-robot"
import { TimerDial } from "./timer-dial"

import {
  useActiveTask,
  useTaskStore,
  formatDuration,
  formatClock,
  taskSpentSeconds,
  isTaskStartAllowed,
} from "../../store/slices/taskSlice"

const ROUND_BUTTON_CLASS =
  "grid size-10 cursor-pointer place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:enabled:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"

interface TimerPanelProps {
  workspaceId?: string | null
  compact?: boolean
}

export function TimerPanel({
  workspaceId = null,
  compact = false,
}: TimerPanelProps) {
  const {
    tasks,
    timer,
    workspaces,
    dayActive,
    startTask,
    holdTask,
    completeTask,
  } = useTaskStore()

  const {
    activeTask: active,
    remainingSeconds: remaining,
    spentSeconds: spent,
  } = useActiveTask()

  const hasActiveTask = !!timer.taskId

  const timerText = active
    ? formatClock(Math.max(0, Math.floor(remaining)))
    : "00:00"

  const onHold = tasks
    .filter(
      (task) =>
        task.status === "ON_HOLD" &&
        (!workspaceId || task.workspaceId === workspaceId),
    )
    .sort((a, b) => a.position - b.position)

  const resumableTask = dayActive && onHold.find((task) =>
    isTaskStartAllowed(tasks, timer, task.id),
  )

  const pct =
    active && active.plannedDurationSeconds > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (spent / active.plannedDurationSeconds) * 100,
          ),
        )
      : 0

  const isFinished = remaining <= 0
  const statusText =
    !active ? "Standby"
      : timer.phase === "paused" ? "Paused"
        : isFinished ? "Time's up"
          : "Focus"
  const activeWorkspace = active
    ? workspaces.find((w) => w.id === active.workspaceId)
    : null

  /*
   * ============================
   * COMPACT TIMER
   * ============================
   */
  if (compact) {
    return (
      <span
        className="
          font-mono
          text-sm
          font-medium
          tabular-nums
          tracking-tight
          text-foreground
        "
      >
        {hasActiveTask
          ? formatDuration(Math.max(0, remaining))
          : "00:00"}
      </span>
    )
  }

  return (
    <section
      aria-label="Focus timer"
      className="
        flex
        h-full
        min-h-0
        flex-col
        overflow-y-auto
        bg-canvas
      "
    >
      <div className="flex shrink-0 flex-col gap-2 px-4 pb-4 pt-3">
        <div className="flex min-h-8 min-w-0 items-center justify-center gap-2 text-center">
          {active && (
            <>
              <span className="flex min-w-0 max-w-[40%] items-center gap-1">
                <Folder className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span
                  className="truncate text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
                  title={activeWorkspace?.name}
                >
                  {activeWorkspace?.name ?? "Workspace"}
                </span>
              </span>
              <span aria-hidden="true" className="h-3 w-px shrink-0 bg-border" />
            </>
          )}
          <div className="flex min-w-0 items-center gap-1">
            {active && <CheckCircle2 className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />}
            <p className="truncate text-xs font-medium text-foreground" title={active?.title}>
              {active?.title ?? (dayActive ? "No active task" : "Start your day to focus")}
            </p>
          </div>
        </div>

        <div className="focus-timer-face">
          <TimerDial progress={pct} finished={!!active && isFinished} label="Planned focus time used">
            <div className="flex items-center gap-1 text-[11px] leading-tight text-muted-foreground">
              <span className="inline-flex" aria-hidden="true"><TimerRobot size={32} /></span>
              {statusText}
            </div>
            <span
              role="timer"
              aria-live="off"
              className="focus-progress-countdown text-foreground"
              data-long={timerText.length > 5 || undefined}
              aria-label={`${timerText} remaining`}
            >
              {timerText}
            </span>
          </TimerDial>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={ROUND_BUTTON_CLASS}
              aria-label={active ? "Pause task" : "Resume task"}
              disabled={!active && !resumableTask}
              onClick={() => active ? holdTask(active.id) : resumableTask && startTask(resumableTask.id)}
            >
              {active ? <Pause className="size-3" aria-hidden="true" /> : <Play className="size-3 fill-current" aria-hidden="true" />}
            </button>
            <button
              type="button"
              className={ROUND_BUTTON_CLASS}
              aria-label="Complete task"
              title="Complete task"
              disabled={!active}
              onClick={() => active && completeTask(active.id)}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] leading-tight text-muted-foreground">
            <span>
              <strong className="font-medium text-foreground tabular-nums">{formatDuration(active ? spent : 0)}</strong>{" "}spent
            </span>
            <span aria-hidden="true" className="h-2.5 w-px shrink-0 bg-border" />
            <span>
              <strong className="font-medium text-foreground tabular-nums">{formatDuration(active?.plannedDurationSeconds ?? 0)}</strong>{" "}planned
            </span>
          </div>
        </div>
      </div>

      {/* ON-HOLD TASKS */}
      <div
        className="
          mt-auto
          border-t
          border-soft
          bg-muted/20
          px-3
          py-3
        "
      >
        <div className="mb-2 flex items-center gap-1.5">

          <span className="text-sm font-semibold text-foreground">
            On hold
          </span>

          <span className="text-[10px] text-steel">
            {onHold.length}
          </span>
        </div>

        {onHold.length === 0 ? (
          <p className="text-[10px] text-steel">
            Nothing on hold.
          </p>
        ) : (
          <ul
            className="
              flex
              max-h-28
              flex-col
              gap-1.5
              overflow-y-auto
            "
          >
            {onHold.map((task) => {
              const rem = Math.max(
                0,
                task.plannedDurationSeconds -
                  taskSpentSeconds(task, timer),
              )

              const canResumeNow = isTaskStartAllowed(
                tasks,
                timer,
                task.id,
              )

              return (
                <li
                  key={task.id}
                  className="
                    flex
                    min-w-0
                    items-center
                    gap-2
                    border
                    border-soft
                    bg-card
                    px-2.5
                    py-2
                  "
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {task.title}
                    </p>

                    <p className="text-[9px] !font-inter text-muted-foreground">
                      {formatDuration(rem)} left
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => startTask(task.id)}
                    disabled={
                      !dayActive || !canResumeNow
                    }
                    className="
                      flex
                      h-7
                      shrink-0
                      items-center
                      gap-1
                      bg-primary
                      px-2
                      text-[10px]
                      font-medium
                      text-primary-foreground
                      transition-opacity
                      hover:opacity-90
                      disabled:cursor-not-allowed
                      disabled:opacity-40
                    "
                  >
                    <Play size={11} />
                    Resume
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {hasActiveTask && onHold.length > 0 && (
          <p className="mt-2 text-[9px] text-muted-foreground">
            Pause or complete the current task to resume another.
          </p>
        )}
      </div>
    </section>
  )
}
