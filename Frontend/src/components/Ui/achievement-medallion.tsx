import { useId, type CSSProperties } from 'react'
import { Anchor } from 'lucide-react'
import captain from '../../assets/achievements/captain.jpg'
import deckhand from '../../assets/achievements/deckhand.jpg'
import lookout from '../../assets/achievements/lookout.jpg'
import navigator from '../../assets/achievements/navigator.jpg'
import scholar from '../../assets/achievements/scholar.jpg'
import shipwright from '../../assets/achievements/shipwright.jpg'
import swordsman from '../../assets/achievements/swordsman.jpg'
import type { Achievement } from './analytics-data'
import './achievement-medallion.css'

const PORTRAITS: Partial<Record<string, { image: string; role: string; ink: string }>> = {
  starter: { image: deckhand, role: 'Deckhand', ink: '#26636a' },
  bronze: { image: swordsman, role: 'Swordsman', ink: '#973e33' },
  silver: { image: navigator, role: 'Navigator', ink: '#3b657f' },
  gold: { image: lookout, role: 'Lookout', ink: '#9b4e21' },
  diamond: { image: shipwright, role: 'Shipwright', ink: '#224e75' },
  platinum: { image: scholar, role: 'Scholar', ink: '#644774' },
  legendary: { image: captain, role: 'Captain', ink: '#8d2f37' },
}

export function AchievementMedallion({
  tier,
  progress = 0,
  compact = false,
}: {
  tier: Achievement
  progress?: number
  compact?: boolean
}) {
  const arcId = useId()
  const portrait = PORTRAITS[tier.id]
  const completion = !tier.unlocked && Number.isFinite(progress)
    ? Math.min(100, Math.max(0, progress))
    : 0
  const style = {
    '--medallion-print': portrait?.ink,
    '--medallion-progress': `${completion}%`,
  } as CSSProperties

  return (
    <span
      className="achievement-medallion"
      data-tier={tier.id}
      data-unlocked={tier.unlocked}
      data-in-progress={completion > 0 || undefined}
      data-compact={compact || undefined}
      style={style}
      aria-hidden="true"
    >
      <span className="achievement-medallion-patch">
        <span className="achievement-medallion-portrait">
          {portrait ? (
            <img src={portrait.image} alt="" width={320} height={320} decoding="async" />
          ) : (
            <Anchor strokeWidth={1.7} focusable="false" />
          )}
        </span>
        {!compact && (
          <svg className="achievement-medallion-lettering" viewBox="0 0 120 120" focusable="false">
            <defs>
              <path id={`${arcId}-top`} d="M 13,60 A 47,47 0 0 1 107,60" />
              <path id={`${arcId}-bottom`} d="M 12,61 A 48,48 0 0 0 108,61" />
            </defs>
            <text className="achievement-medallion-brand" textAnchor="middle">
              <textPath href={`#${arcId}-top`} startOffset="50%">Orbito</textPath>
            </text>
            <text className="achievement-medallion-role" textAnchor="middle">
              <textPath href={`#${arcId}-bottom`} startOffset="50%">{portrait?.role ?? 'Voyager'}</textPath>
            </text>
          </svg>
        )}
      </span>
    </span>
  )
}
