import type { Ref } from "react"
import { CheckCircle2, Folder, X } from "lucide-react"

import { Button } from "./button"
import { TimerDial } from "./timer-dial"
import { RobotHead } from "./robot-head"
import { formatDuration, RESPONSE_WINDOW_MS } from "../../store/slices/taskSlice"

interface CheckinCardProps {
  workspaceLabel: string
  taskTitle: string
  spentSeconds: number
  secondsLeft: number
  onContinue: () => void
  onPause: () => void
  primaryRef?: Ref<HTMLButtonElement>
  /** Marks the header as the drag handle of a frameless desktop window. */
  draggable?: boolean
  className?: string
  embedded?: boolean
}

/** "Still focusing?" prompt body, shared by the in-app dialog and the desktop overlay window. */
export function CheckinCard({
  workspaceLabel,
  taskTitle,
  spentSeconds,
  secondsLeft,
  onContinue,
  onPause,
  primaryRef,
  draggable = false,
  className = "",
  embedded = false,
}: CheckinCardProps) {
  const windowSeconds = RESPONSE_WINDOW_MS / 1000
  const progress = Math.min(100, (secondsLeft / windowSeconds) * 100)
  const countdownText = `00:${String(secondsLeft).padStart(2, "0")}`

  return (
    <div
      role={embedded ? undefined : 'dialog'}
      aria-modal={embedded ? undefined : true}
      aria-labelledby={embedded ? undefined : 'checkin-title'}
      aria-describedby={embedded ? undefined : 'checkin-desc'}
      className={`${embedded ? 'flex min-h-0 w-full flex-col' : 'kumo-dialog relative max-h-[calc(100dvh-2rem)] w-full'} ${className}`}
    >
      {!embedded && <header
        className="kumo-dialog-header"
        {...(draggable ? { "data-tauri-drag-region": true } : {})}
      >
        <div className="min-w-0" {...(draggable ? { "data-tauri-drag-region": true } : {})}>
          <h2 id="checkin-title" className="kumo-dialog-title">
            Still focusing?
          </h2>
          <p id="checkin-desc" className="app-section-subtitle">
            {"If you don't respond, this task will go on hold automatically."}
          </p>
        </div>

        <button
          type="button"
          onClick={onContinue}
          aria-label="Close and continue"
          className="kumo-dialog-close"
        >
          <X className="size-4" />
        </button>
      </header>}

      <div className={embedded ? 'flex min-h-0 flex-col' : 'kumo-dialog-card'}>
      <div className={embedded ? 'flex flex-col gap-4' : 'kumo-dialog-body'}>
      <div className="flex h-10 min-w-0 shrink-0 items-center justify-center gap-2 rounded-md border border-soft bg-background px-3 text-center">
        <span className="flex min-w-0 max-w-[40%] items-center gap-1">
          <Folder className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span
            className="truncate text-[9px] font-medium font-inter! uppercase tracking-widest text-muted-foreground"
            title={workspaceLabel}
          >
            {workspaceLabel}
          </span>
        </span>

        <span aria-hidden="true" className="h-3 w-px shrink-0 bg-border" />

        <span className="flex min-w-0 items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="truncate text-xs font-medium text-foreground font-inter!" title={taskTitle}>
            {taskTitle}
          </p>
        </span>
      </div>

      <div className="flex justify-center">
        <div className="w-full max-w-46">
          <TimerDial progress={progress} finished={secondsLeft === 0} label="Time left to respond">
            <span className="flex items-center gap-1 text-[11px] leading-tight text-muted-foreground">
              <span className="inline-flex" aria-hidden="true">
                <RobotHead state="listening" size={16} color="currentColor" />
              </span>
              Auto-pause
            </span>
            <span
              role="timer"
              aria-live="off"
              className="focus-progress-countdown text-foreground"
              aria-label={`${secondsLeft} seconds until auto-pause`}
            >
              {countdownText}
            </span>
            <span className="text-[11px] leading-tight text-muted-foreground">
              <strong className="font-medium text-foreground tabular-nums">{formatDuration(spentSeconds)}</strong>{" "}spent so far
            </span>
          </TimerDial>
        </div>
      </div>

      </div>
      {!embedded && <footer className="kumo-dialog-footer">
        <Button onClick={onPause} className="kumo-button">
          Pause it
        </Button>

        <Button
          ref={primaryRef}
          onClick={onContinue}
          className="kumo-button kumo-button--primary"
        >
          Yes, continue
        </Button>
      </footer>}
      </div>
    </div>
  )
}
