import type { CSSProperties } from 'react'
import { Crown, Flame, Gem, Mountain, Orbit, Shield, Sun, type LucideIcon } from 'lucide-react'
import type { Achievement } from './analytics-data'
import './achievement-medallion.css'

const EMBLEMS: Partial<Record<string, LucideIcon>> = {
  starter: Flame,
  bronze: Mountain,
  silver: Shield,
  gold: Sun,
  diamond: Gem,
  platinum: Crown,
  legendary: Orbit,
}

export function AchievementMedallion({ tier, progress = 0 }: { tier: Achievement; progress?: number }) {
  const Emblem = EMBLEMS[tier.id] ?? Flame
  const completion = !tier.unlocked && Number.isFinite(progress)
    ? Math.min(100, Math.max(0, progress))
    : 0
  const style = {
    '--medallion-tier': tier.color || undefined,
    '--medallion-progress': completion > 0 ? `${completion}%` : undefined,
  } as CSSProperties

  return (
    <span
      className="achievement-medallion"
      data-tier={tier.id}
      data-unlocked={tier.unlocked}
      style={style}
      aria-hidden="true"
    >
      <span className="achievement-medallion-rim" />
      <span className="achievement-medallion-face">
        <Emblem className="achievement-medallion-emblem" strokeWidth={2.35} focusable="false" />
      </span>
    </span>
  )
}
