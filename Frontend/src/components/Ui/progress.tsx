import type { CSSProperties } from "react"
import { cn } from "../../lib/utills"
import "./progress.css"

interface ProgressProps {
  value: number
  label?: string
  size?: "sm" | "md" | "lg"
  variant?: "dotted" | "segmented"
  replayKey?: number
  accent?: string
  className?: string
}

const SEGMENT_COUNT = 10

export function Progress({
  value, label, size = "md", variant = "dotted", replayKey = 0, accent, className,
}: ProgressProps) {
  const percent = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
  const segmented = variant === "segmented"

  return (
    <div
      className={cn(segmented ? "app-segmented-progress" : "app-progress", className)}
      data-size={size}
      data-complete={percent === 100 || undefined}
      style={accent ? { "--progress-accent": accent } as CSSProperties : undefined}
      {...(label ? {
        role: "progressbar",
        "aria-label": label,
        "aria-valuenow": Math.round(percent),
        "aria-valuemin": 0,
        "aria-valuemax": 100,
      } : { "aria-hidden": true })}
    >
      {segmented ? Array.from({ length: SEGMENT_COUNT }, (_, index) => {
        const fill = Math.min(100, Math.max(0, percent * SEGMENT_COUNT - index * 100))
        return (
          <span className="app-segmented-progress-segment" key={index} aria-hidden="true">
            <span
              key={replayKey}
              className="app-segmented-progress-fill"
              style={{ inlineSize: `${fill}%` }}
            />
          </span>
        )
      }) : (
        <span className="app-progress-value" style={{ inlineSize: `${percent}%` }} aria-hidden="true" />
      )}
    </div>
  )
}
