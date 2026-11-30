import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CircleAlert, CircleCheck, Info, Loader2, X } from 'lucide-react'
import { Progress } from './progress'

export type AppToastType = 'success' | 'error' | 'warning' | 'info' | 'loading'

export interface AppToastAction {
  label: ReactNode
  onClick: () => void
}

export interface AppToastProps {
  type: AppToastType
  title: ReactNode
  description?: ReactNode
  action?: AppToastAction
  /** Auto-close delay in ms. `Infinity` keeps the toast open. */
  duration: number
  showCountdown?: boolean
  onDismiss: () => void
}

const STATUS: Record<AppToastType, { icon: typeof Info; label: string }> = {
  success: { icon: CircleCheck, label: 'Success' },
  error: { icon: CircleAlert, label: 'Error' },
  warning: { icon: AlertTriangle, label: 'Warning' },
  info: { icon: Info, label: 'Info' },
  loading: { icon: Loader2, label: 'Loading' },
}

export function AppToast({ type, title, description, action, duration, showCountdown, onDismiss }: AppToastProps) {
  const { icon: Icon, label } = STATUS[type]
  const timed = Number.isFinite(duration) && duration > 0

  const [remainingMs, setRemainingMs] = useState(duration)
  const [stopped, setStopped] = useState(false)
  const [hovered, setHovered] = useState(false)
  const dismissedRef = useRef(false)

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return
    dismissedRef.current = true
    onDismiss()
  }, [onDismiss])

  const running = timed && !stopped && !hovered

  useEffect(() => {
    if (!running) return
    let last = performance.now()
    const interval = setInterval(() => {
      const now = performance.now()
      const delta = now - last
      last = now
      setRemainingMs((ms) => Math.max(0, ms - delta))
    }, 100)
    return () => clearInterval(interval)
  }, [running])

  useEffect(() => {
    if (timed && remainingMs <= 0) dismiss()
  }, [timed, remainingMs, dismiss])

  const seconds = Math.max(1, Math.ceil(remainingMs / 1000))
  const progress = timed ? Math.max(0, Math.min(1, remainingMs / duration)) : 0
  const footerVisible = timed && showCountdown

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      data-toast-type={type}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="app-toast relative w-full overflow-hidden border text-left font-sans"
    >
      <span aria-hidden="true" className="app-toast-glow pointer-events-none absolute inset-x-0 top-0 h-16" />
      <span aria-hidden="true" className="app-toast-edge pointer-events-none absolute inset-x-6 top-0 h-px" />

      <div className="relative flex items-start gap-3 px-4 pb-4 pt-3.5">
        <span className="mt-px shrink-0 text-[var(--toast-tone)]">
          <Icon size={20} strokeWidth={1.75} className={type === 'loading' ? 'animate-spin' : undefined} aria-hidden="true" />
          <span className="sr-only">{label}:</span>
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-5 text-pretty">{title}</p>
          {description ? (
            <p className="mt-1 text-[13px] leading-5 text-[var(--color-text-secondary)] text-pretty">{description}</p>
          ) : null}
          {action ? (
            <button
              type="button"
              onClick={() => {
                action.onClick()
                dismiss()
              }}
              className="app-toast-control mt-3 inline-flex h-8 items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface-soft)] px-3 text-[13px] font-medium transition-colors hover:bg-[var(--color-surface)]"
            >
              {action.label}
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={dismiss}
          aria-label="Close notification"
          className="app-toast-control -mr-1 -mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface)] hover:text-[var(--color-text-primary)]"
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      {footerVisible ? (
        <div className="relative border-t border-[var(--color-border-soft)] bg-[var(--color-surface-soft)] px-4 py-2 text-xs text-[var(--color-text-secondary)]">
          {stopped ? (
            <span>Auto-close stopped.</span>
          ) : (
            <span>
              {'This message will close in '}
              <span className="tabular-nums">{seconds}</span>
              {seconds === 1 ? ' second. ' : ' seconds. '}
              <button
                type="button"
                onClick={() => setStopped(true)}
                className="app-toast-control font-medium text-[var(--color-text-primary)] underline-offset-2 hover:underline"
              >
                Click to stop
              </button>
              .
            </span>
          )}
        </div>
      ) : null}

      {timed && !stopped ? (
        <Progress
          value={progress * 100}
          size="sm"
          accent="var(--toast-tone)"
          className={`app-toast-countdown ${footerVisible ? 'opacity-90' : 'opacity-50'}`}
        />
      ) : null}
    </div>
  )
}
