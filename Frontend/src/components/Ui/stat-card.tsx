import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, Clock, ListChecks, Minus, Target, Timer, type LucideIcon } from 'lucide-react'
import {
  type ComparisonMode,
  type Metric,
  formatValue,
  metricValues,
} from './analytics-data'

const ICONS = {
  focus: Clock,
  tasks: ListChecks,
  rate: Target,
  sessions: Timer,
} as const

export function MetricCard({
  icon: Icon,
  label,
  value,
  footer,
  trend,
}: {
  icon: LucideIcon
  label: string
  value: string
  footer?: ReactNode
  trend?: 'up' | 'down' | 'flat'
}) {
  return (
    <div className="workspace-metric" data-trend={trend}>
      <div className="flex items-center justify-between gap-3">
        <span className="workspace-metric-label">{label}</span>
        <span className="workspace-metric-icon shrink-0" aria-hidden="true">
          <Icon className="size-4" strokeWidth={1.7} />
        </span>
      </div>
      <div className="workspace-metric-value">{value}</div>
      {footer && <div className="workspace-metric-footer">{footer}</div>}
    </div>
  )
}

export function StatCard({
  metric,
  mode,
}: {
  metric: Metric
  mode: ComparisonMode
  index?: number
}) {
  const Icon = ICONS[metric.key]
  const { current, previous, delta } = metricValues(metric, mode)
  const trend = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
  const TrendIcon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  const periodLabel = mode === 'today' ? 'yesterday' : 'last week'

  return (
    <MetricCard
      icon={Icon}
      label={metric.label}
      value={formatValue(metric, current)}
      trend={trend}
      footer={
        <>
          <span className="workspace-metric-delta" data-trend={trend}>
            <TrendIcon className="size-3" aria-hidden="true" />
            <span>{delta > 0 ? '+' : ''}{delta}%</span>
          </span>
          <span>vs {formatValue(metric, previous)} {periodLabel}</span>
        </>
      }
    />
  )
}
