import { useId, type CSSProperties } from 'react'
import { Anchor } from 'lucide-react'
import admiral from '../../assets/achievements/admiral.jpg'
import boatswain from '../../assets/achievements/boatswain.jpg'
import captain from '../../assets/achievements/captain.jpg'
import commodore from '../../assets/achievements/commodore.jpg'
import corsair from '../../assets/achievements/corsair.jpg'
import deckhand from '../../assets/achievements/deckhand.jpg'
import fleetAdmiral from '../../assets/achievements/fleet-admiral.jpg'
import helmsman from '../../assets/achievements/helmsman.jpg'
import lookout from '../../assets/achievements/lookout.jpg'
import navigator from '../../assets/achievements/navigator.jpg'
import pirateKing from '../../assets/achievements/pirate-king.jpg'
import scholar from '../../assets/achievements/scholar.jpg'
import shipwright from '../../assets/achievements/shipwright.jpg'
import swordsman from '../../assets/achievements/swordsman.jpg'
import type { Achievement } from './analytics-data'
import './achievement-medallion.css'

const PORTRAITS: Partial<Record<string, { image: string; ink: string }>> = {
  starter: { image: deckhand, ink: '#26636a' },
  bronze: { image: swordsman, ink: '#973e33' },
  silver: { image: navigator, ink: '#3b657f' },
  gold: { image: lookout, ink: '#9b4e21' },
  diamond: { image: shipwright, ink: '#224e75' },
  helmsman: { image: helmsman, ink: '#27695e' },
  platinum: { image: scholar, ink: '#644774' },
  boatswain: { image: boatswain, ink: '#81521e' },
  legendary: { image: captain, ink: '#8d2f37' },
  corsair: { image: corsair, ink: '#654254' },
  commodore: { image: commodore, ink: '#374970' },
  admiral: { image: admiral, ink: '#215e64' },
  'fleet-admiral': { image: fleetAdmiral, ink: '#583953' },
  'pirate-king': { image: pirateKing, ink: '#6d371f' },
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
            <img src={portrait.image} alt="" width={320} height={320} loading={compact ? 'eager' : 'lazy'} decoding="async" />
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
              <textPath href={`#${arcId}-bottom`} startOffset="50%">{tier.title}</textPath>
            </text>
          </svg>
        )}
      </span>
    </span>
  )
}
