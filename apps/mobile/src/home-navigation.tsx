import { useEffect, useState } from 'react'
import { Pressable, View, Text } from 'react-native'
import {
  House,
  Columns3,
  CalendarDays,
  Folder,
  LayoutGrid,
  Bell,
  Sun,
  Moon,
} from 'lucide-react-native'
import { router } from 'expo-router'
import { SvgXml } from 'react-native-svg'
import type { Board, Task } from './api'
import { Logo } from './entry-ui'
import { s, type Palette } from './home-style'
import { timerMascot } from './home-mascot'

export function FocusPill({
  session,
  task,
  c,
}: {
  session: NonNullable<Board['activeSession']>
  task: Task
  c: Palette
}) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const interval = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])
  const spent =
    task.spentSeconds +
    Math.max(
      0,
      Math.floor((now - session.startedAt) / 1000) - session.committedSeconds,
    )
  const remaining = task.plannedDurationSeconds
    ? task.plannedDurationSeconds - spent
    : spent
  const seconds = Math.abs(remaining)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'Focus timer for ' + task.title}
      onPress={() => router.push('/timer')}
      style={[
        s.row,
        {
          flexShrink: 1,
          height: 48,
          borderRadius: 24,
          backgroundColor: c.raise,
          paddingLeft: 6,
          paddingRight: 12,
          gap: 4,
        },
      ]}
    >
      <SvgXml xml={timerMascot} width={34} height={34} />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          flexShrink: 1,
          fontFamily: 'EntryDisplay',
          fontVariant: ['tabular-nums'],
          fontSize: 14,
          color: c.ink,
        }}
      >
        {remaining < 0 ? '+' : ''}
        {String(Math.floor(seconds / 60)).padStart(2, '0')}:
        {String(seconds % 60).padStart(2, '0')}
      </Text>
    </Pressable>
  )
}

export function Header({
  c,
  name,
  initials,
  board,
  theme,
  activity,
  hasActivity,
  tour,
}: {
  c: Palette
  name: string
  initials: string
  board?: Board
  theme: () => void
  activity: () => void
  hasActivity: boolean
  tour: () => void
}) {
  const hour = new Date().getHours()
  const greeting =
    hour < 12
      ? 'morning'
      : hour < 17
        ? 'afternoon'
        : hour < 21
          ? 'evening'
          : 'night'
  const session = board?.activeSession
  const task = session && board?.tasks.find((t) => t.id === session.taskId)
  const Mode = c.dark ? Sun : Moon
  const circle = [s.circle, { backgroundColor: c.raise }]
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 20 }}>
      <View style={s.row}>
        <Pressable
          style={circle}
          accessibilityRole="button"
          accessibilityLabel="Overview tour"
          onPress={tour}
        >
          <Logo size={24} color={c.accent} />
        </Pressable>
        {session && task && <FocusPill session={session} task={task} c={c} />}
        <View style={{ flexGrow: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Switch light or dark theme"
          onPress={theme}
          style={circle}
        >
          <Mode size={20} color={c.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Recent activity"
          onPress={activity}
          style={circle}
        >
          <Bell size={20} color={c.ink} />
          {hasActivity && (
            <View
              style={{
                position: 'absolute',
                right: 2,
                top: 2,
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: c.accent,
                borderWidth: 2,
                borderColor: c.bg,
              }}
            />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Your profile"
          onPress={() => router.push('/profile')}
          style={[s.circle, { backgroundColor: c.accent }]}
        >
          <Text
            style={{ color: c.on, fontFamily: 'EntryDisplay', fontSize: 16 }}
          >
            {initials}
          </Text>
        </Pressable>
      </View>
      <Text
        style={{
          fontFamily: 'Inter',
          fontSize: 15,
          color: c.muted,
          marginTop: 24,
        }}
      >
        Good {greeting},
      </Text>
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: 'EntryDisplay',
          fontSize: 34,
          lineHeight: 43,
          color: c.ink,
        }}
      >
        {name}
      </Text>
    </View>
  )
}

export function Dock({
  home,
  more,
  kanban,
  selected,
}: {
  home: () => void
  more: () => void
  selected?: 'Calendar' | 'Notes' | 'More'
  kanban?: () => void
}) {
  const links = [
    ['Home', House, home],
    ['Kanban', Columns3, kanban ?? (() => router.push('/kanban'))],
    ['Calendar', CalendarDays, () => router.push('/calendar')],
    ['Notes', Folder, () => router.push('/notes')],
    ['More', LayoutGrid, more],
  ] as const
  return (
    <View style={s.dock}>
      {links.map(([label, Icon, onPress]) => {
        const active = label === (selected ?? (kanban ? 'Kanban' : 'Home'))
        return (
          <Pressable
            key={label}
            accessibilityRole={active ? 'tab' : 'button'}
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={onPress}
            style={[
              s.row,
              {
                height: 52,
                justifyContent: 'center',
                borderRadius: 26,
                gap: 8,
              },
              active
                ? { backgroundColor: '#8ab6bc', paddingHorizontal: 16 }
                : { backgroundColor: '#434a4a', flex: 1 },
            ]}
          >
            <Icon size={20} color={active ? '#0d0d0d' : '#f0f0f0'} />
            {active && (
              <Text
                style={{
                  color: '#0d0d0d',
                  fontFamily: 'EntryDisplay',
                  fontSize: 15,
                }}
              >
                {label}
              </Text>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

const tourSteps = [
  ['Overview', 'See your focus time, recent activity and progress here.'],
  [
    'Start your day',
    'Open Day controls in More to enable task timers. End your day to pause your task and see a summary.',
  ],
  [
    'Kanban',
    'Create a workspace, then add tasks and move them across the board. Start a task to track focus time.',
  ],
  [
    'Calendar',
    'Schedule tasks and see what’s coming up by day, week or month.',
  ],
  [
    'Notes',
    'Keep ideas and learning resources together in folders and topics.',
  ],
  [
    'Session',
    'Open Reports in More to review your focus sessions and see where you spent your time.',
  ],
]
export function HomeTour({ c, close }: { c: Palette; close: () => void }) {
  const [step, setStep] = useState(0)
  const last = step === tourSteps.length - 1
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 6 }}>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[s.title, { fontSize: 24, lineHeight: 32, color: c.ink }]}
        >
          {tourSteps[step][0]}
        </Text>
        <Text
          style={{
            fontFamily: 'Inter',
            fontSize: 15,
            lineHeight: 24,
            color: c.muted,
          }}
        >
          {tourSteps[step][1]}
        </Text>
      </View>
      <View
        style={s.row}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 1, now: step + 1, max: tourSteps.length }}
      >
        {tourSteps.map(([title], i) => (
          <View
            key={title}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: i <= step ? c.accent : c.card,
            }}
          />
        ))}
      </View>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          style={[
            s.button,
            { flex: 1, minHeight: 56, backgroundColor: c.card },
          ]}
          onPress={step ? () => setStep(step - 1) : close}
        >
          <Text style={[s.label, { color: c.ink }]}>
            {step ? 'Back' : 'Skip'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={[
            s.button,
            { flex: 1, minHeight: 56, backgroundColor: c.accent },
          ]}
          onPress={last ? close : () => setStep(step + 1)}
        >
          <Text style={[s.label, { color: c.on }]}>
            {last ? 'Got it' : 'Next'}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
