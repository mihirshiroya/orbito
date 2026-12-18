'use client'

import { memo, useEffect, useRef, useState, useId } from 'react'
export type RobotState = 'idle' | 'active' | 'thinking' | 'sleeping' | 'happy' | 'listening' | 'surprised' | 'error'

export interface RobotHeadProps {
  state?: RobotState
  color?: string
  size?: number
  blink?: boolean
  followCursor?: boolean
  paused?: boolean
  className?: string
}

export function useRobotPresence(state: RobotState, autoSleep = false, sleepAfter = 15000) {
  const [asleep, setAsleep] = useState(false)
  useEffect(() => {
    if (!autoSleep) return
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setAsleep(document.hidden)
      clearTimeout(timer)
      if (!document.hidden) timer = setTimeout(() => setAsleep(true), sleepAfter)
    }
    wake()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('pointerdown', wake, { passive: true })
    window.addEventListener('keydown', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', wake)
      window.removeEventListener('keydown', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [autoSleep, sleepAfter, state])
  return autoSleep && asleep ? 'sleeping' : state
}

export const RobotHead = memo(function RobotHead({ state = 'idle', color = '#d16429', size = 80, blink = true, followCursor = false, paused = false, className = '' }: RobotHeadProps) {
  const gradient = useId()
  const root = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = root.current
    if (!element) return
    const reset = () => {
      element.style.setProperty('--look-x', '0px')
      element.style.setProperty('--look-y', '0px')
    }
    if (!followCursor || paused || state === 'sleeping' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      reset()
      return
    }
    let frame = 0
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const bounds = element.getBoundingClientRect()
        const x = Math.max(-2, Math.min(2, (event.clientX - bounds.left - bounds.width / 2) / 130))
        const y = Math.max(-2, Math.min(2, (event.clientY - bounds.top - bounds.height / 2) / 160))
        element.style.setProperty('--look-x', `${x}px`)
        element.style.setProperty('--look-y', `${y}px`)
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', reset)
      reset()
    }
  }, [followCursor, paused, state])

  const sleeping = state === 'sleeping'
  const happy = state === 'happy'
  const surprised = state === 'surprised'
  const small = size < 48
  const ink = '#602916'
  const cream = '#fff0c5'

  return (
    <span
      ref={root}
      role="img"
      aria-label={`Miss Minutes, ${state}`}
      className={`minutes-companion ${className}`}
      data-state={state}
      data-blink={blink}
      data-paused={paused}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 120 124" width="100%" height="100%" aria-hidden="true"
        fill="none" stroke={ink} strokeWidth={small ? 3 : 2} strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <radialGradient id={gradient} cx="73%" cy="29%" r="82%">
            <stop stopColor={color} />
            <stop offset=".62" stopColor={color} />
            <stop offset="1" stopColor="#ac431b" />
          </radialGradient>
          <radialGradient id={`${gradient}-light`} cx="75%" cy="27%" r="61%">
            <stop stopColor="#ffd68d" stopOpacity=".48" />
            <stop offset="1" stopColor="#ffb24d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="minutes-body">
          {[false, true].map(right => (
            <g key={String(right)} transform={right ? 'translate(120 0) scale(-1 1)' : undefined}>
              <g className={right ? 'minutes-boot' : undefined}>
                <path d="M51 85Q48 94 51 108" strokeWidth="4" />
                <path d="M46 106H55L56 118H34Q32 112 40 111Q45 111 46 106Z" fill="#ed772c" />
                <path d="M46 108H54M36 116H54" stroke={cream} strokeWidth="2.5" />
              </g>
              {(right || state !== 'thinking') && (
                <g className={right ? 'minutes-arm minutes-right' : 'minutes-arm minutes-left'}>
                  <path d="M20 48Q12 55 14 74" strokeWidth="3.5" />
                  <path d="M9 74Q6 74 5 80Q3 86 7 85L8 81Q7 91 12 88L13 82Q14 90 17 86L17 80Q22 84 21 79Q20 75 17 74Z" fill={cream} strokeWidth="1.7" />
                  <rect x="9" y="70" width="10" height="5" rx="2.5" fill={cream} strokeWidth="1.7" />
                </g>
              )}
            </g>
          ))}
          <g className="minutes-dial">
            <circle cx="62" cy="49" r="43" fill="#aa481f" />
            <circle cx="59" cy="48" r="43" fill={`url(#${gradient})`} stroke="#8e3517" />
            <circle cx="59" cy="48" r="42" fill={`url(#${gradient}-light)`} stroke="none" />
            <path d="M25 25A41 41 0 0 1 97 33" stroke="#ffdb92" strokeWidth="1.3" opacity=".65" />
            {Array.from({ length: 12 }, (_, index) => (
              <path key={index} transform={`rotate(${index * 30} 59 48)`}
                d={index % 3 === 0 ? 'M59 10V19' : 'M59 10V14'}
                strokeWidth={index % 3 === 0 ? 3.7 : small ? 2 : 1.4} stroke="#853014" />
            ))}
            <g className="minutes-eyes">
              {[44, 74].map(x => (
                <g key={x} transform={`translate(${x} 43)`}>
                  {sleeping || happy ? (
                    <path d={happy ? 'M-8 2Q0-12 8 2' : 'M-8 0Q0 9 8 0'} strokeWidth="3.6" />
                  ) : (
                    <>
                      <path d="M-7-7L-11-11M-4-10L-6-15M0-11L-1-16" strokeWidth="2" />
                      <path d="M-9 5C-10-16 7-18 9 2Q10 12 0 12Q-9 12-9 5Z" fill={cream} strokeWidth="2.1" />
                      <g className="minutes-pupil">
                        <ellipse cx="0" cy="0" rx={surprised ? 4 : 5.5} ry={surprised ? 6 : 9.5} fill="#502619" stroke="none" />
                        <circle cx="-1.7" cy="-5" r="1.8" fill="#fff9de" stroke="none" />
                      </g>
                    </>
                  )}
                </g>
              ))}
            </g>
            <circle cx="59" cy="49" r="2.5" fill="#943c1c" stroke="none" />
            {happy || state === 'active' ? (
              <g>
                <path d="M47 59Q59 63 71 57C68 72 51 73 47 59Z" fill="#542417" />
                <path d="M54 66Q59 62 65 66Q60 70 54 66" stroke="none" fill="#ff9871" />
              </g>
            ) : surprised || sleeping ? (
              <ellipse cx="59" cy="63" rx={sleeping ? 3 : 5} ry={sleeping ? 2 : 6} fill={ink} />
            ) : state === 'error' ? (
              <path d="M49 66Q59 55 69 66M35 27L48 23M70 23L83 27" strokeWidth="3" />
            ) : state === 'thinking' || state === 'listening' ? (
              <path d="M50 65Q54 60 67 61Q69 64 50 65Z" fill="#ffd08c" />
            ) : (
              <path d="M48 61Q59 72 71 59" strokeWidth="3.2" />
            )}
          </g>
          {state === 'thinking' && (
            <g>
              <path d="M19 60Q4 92 32 78" strokeWidth="3.5" />
              <path d="M30 76Q29 70 34 70L37 71L43 65Q47 62 48 66L43 73Q47 77 42 81Q35 85 30 80Z" fill={cream} />
              <path d="M30 74 34 82" stroke={cream} strokeWidth="4" />
            </g>
          )}
        </g>
      </svg>
    </span>
  )
})

export interface NotchRobotProps extends RobotHeadProps {
  autoSleep?: boolean
  sleepAfter?: number
  onInteract?: () => void
}

export function NotchRobot({ state = 'idle', size = 40, autoSleep = true, sleepAfter = 15000, onInteract, ...props }: NotchRobotProps) {
  const presentState = useRobotPresence(state, autoSleep, sleepAfter)
  const [greeting, setGreeting] = useState(false)
  useEffect(() => {
    if (!greeting) return
    const timer = setTimeout(() => setGreeting(false), 1800)
    return () => clearTimeout(timer)
  }, [greeting])

  return (
    <div className="notch">
      <span className="notchDot" />
      <button type="button" className="notchButton" aria-label="Say hello to Miss Minutes" onClick={() => { setGreeting(true); onInteract?.() }}>
        <RobotHead {...props} size={size} state={greeting ? 'happy' : presentState} />
      </button>
      <span className="notchSpeaker" />
    </div>
  )
}
