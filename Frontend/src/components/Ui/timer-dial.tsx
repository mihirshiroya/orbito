import type { ReactNode } from "react"
import "./timer-dial.css"

const TICK_COUNT = 80
const TICK_ANGLES = Array.from({ length: TICK_COUNT }, (_, index) => index * 360 / TICK_COUNT)

interface TimerDialProps {
  progress?: number
  finished?: boolean
  label?: string
  children: ReactNode
}

export function TimerDial({
  progress = 0,
  finished = false,
  label,
  children,
}: TimerDialProps) {
  const clamped = Number.isNaN(progress) ? 0 : Math.min(100, Math.max(0, progress))
  const filledTicks = Math.round(clamped * TICK_COUNT / 100)

  return (
    <div className="focus-progress-dial" data-finished={finished}>
      {label && (
        <span
          className="sr-only"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(clamped)}
        />
      )}
      <svg
        viewBox="0 0 224 224"
        className="focus-progress-arc"
        fill="none"
        strokeWidth={1.8}
        strokeLinecap="round"
        aria-hidden="true"
        focusable="false"
      >
        {TICK_ANGLES.map((angle, index) => (
          <path
            key={angle}
            className="focus-progress-tick"
            data-filled={index < filledTicks}
            d="M 112 10 V 24 M 112 28 V 34"
            transform={`rotate(${angle} 112 112)`}
          />
        ))}
      </svg>

      <div className="focus-progress-reading">{children}</div>
    </div>
  )
}
