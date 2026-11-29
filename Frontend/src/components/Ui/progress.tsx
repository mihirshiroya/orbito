import type { CSSProperties } from "react"
import { cn } from "../../lib/utills"
import "./progress.css"

interface ProgressProps {
  value: number
  label?: string
  size?: "sm" | "md" | "lg"
  accent?: string
  className?: string
}

export function Progress({ value, label, size = "md", accent, className }: ProgressProps) {
  const percent = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0

  return (
    <div
      className={cn("app-progress", className)}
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
      <span className="app-progress-value" style={{ inlineSize: `${percent}%` }} aria-hidden="true" />
    </div>
  )
}
