import { useEffect, useState } from 'react'
import { Pressable, View, Text, useColorScheme } from 'react-native'
import {
  Clock,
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
import type { Board, Task } from './api'
import { homeColors, s, type Palette } from './home-style'

export function FocusPill({
  session,
  expanded = false,
  task,
  c,
}: {
  expanded?: boolean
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
          height: expanded ? 60 : 40,
          borderRadius: expanded ? 19 : 24,
          backgroundColor: c.card,
          paddingLeft: 12,
          paddingRight: 12,
          gap: 4,
        },
      ]}
    >
      <Clock size={18} color={c.accent} />
      {expanded && (
        <Text
          numberOfLines={1}
          style={[s.label, { flex: 1, marginHorizontal: 6, color: c.ink }]}
        >
          {task.title}
        </Text>
      )}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          flexShrink: 1,
          fontFamily: 'EntryDisplay',
          fontVariant: ['tabular-nums'],
          fontSize: 14,
          color: c.accent,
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
  theme,
  activity,
  hasActivity,
}: {
  c: Palette
  name: string
  initials: string
  theme: () => void
  activity: () => void
  hasActivity: boolean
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
  const Mode = c.dark ? Sun : Moon
  const circle = [s.circle, { backgroundColor: c.card }]
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 20 }}>
      <View style={s.row}>
        <Pressable
          style={[s.circle, { backgroundColor: '#e0d4ff' }]}
          accessibilityLabel="Your profile"
          accessibilityRole="button"
          onPress={() => router.push('/profile')}
        >
          <Text style={[s.label, { color: '#281d39' }]}>{initials}</Text>
        </Pressable>
        <View style={{ flex: 1, marginLeft: 4 }}>
          <Text style={[s.small, { color: c.muted }]}>Good {greeting},</Text>
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            style={[s.title, { color: c.ink }]}
          >
            {name}
          </Text>
        </View>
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
      </View>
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
  const c = homeColors(useColorScheme() === 'dark')
  const links = [
    ['Home', House, home],
    ['Kanban', Columns3, kanban ?? (() => router.push('/kanban'))],
    ['Calendar', CalendarDays, () => router.push('/calendar')],
    ['Notes', Folder, () => router.push('/notes')],
    ['More', LayoutGrid, more],
  ] as const
  return (
    <View style={[s.dock, { backgroundColor: c.bg, borderTopColor: c.line }]}>
      {links.map(([label, Icon, onPress]) => {
        const active = label === (selected ?? (kanban ? 'Kanban' : 'Home'))
        return (
          <Pressable
            key={label}
            accessibilityRole={active ? 'tab' : 'button'}
            accessibilityState={{ selected: active }}
            accessibilityLabel={label}
            onPress={onPress}
            style={{
              flex: 1,
              minHeight: 56,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Icon
              size={21}
              strokeWidth={active ? 2.3 : 1.6}
              color={active ? c.ink : c.muted}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{
                fontFamily: active ? 'InterMedium' : 'Inter',
                fontSize: 11,
                color: active ? c.ink : c.muted,
              }}
            >
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
