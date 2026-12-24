import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import {
  CalendarDays,
  Clock,
  Ellipsis,
  Play,
  Pause,
  CircleCheck,
} from 'lucide-react-native'
import type { Board, Task } from './api'
import { s, type Palette } from './home-style'

const priorities: Record<string, [string, string, string, string]> = {
  URGENT: ['#f3e8ff', '#6b21a8', '#321145', '#d8b4fe'],
  HIGH: ['#fee2e2', '#b91c1c', '#3b1212', '#fca5a5'],
  MEDIUM: ['#fef9c3', '#854d0e', '#35260a', '#facc15'],
  LOW: ['#dcfce7', '#15803d', '#0c2d19', '#4ade80'],
}
const dots = ['#8b5cf6', '#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#06b6d4']
function duration(seconds: number) {
  return (
    Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
  )
}

export function TaskCard({
  task,
  board,
  c,
  disabled,
  open,
  actions,
  focus,
}: {
  task: Task
  board: Board
  c: Palette
  disabled: boolean
  open: () => void
  actions: () => void
  focus: () => void
}) {
  const active =
    board.activeSession?.taskId === task.id ? board.activeSession : null
  const completed = task.status === 'COMPLETED'
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  const seconds =
    (task.spentSeconds || 0) +
    (active
      ? Math.max(
          0,
          Math.floor((now - active.startedAt) / 1000) - active.committedSeconds,
        )
      : 0)
  const planned = task.plannedDurationSeconds
  const percent = planned ? Math.min(100, (100 * seconds) / planned) : 0
  const workspace = board.workspaces.findIndex((w) => w.id === task.workspaceId)
  const priority = task.priority || 'Normal'
  const colors = priorities[priority.toUpperCase()]
  const available =
    task.startDate && task.startDate > Date.now()
      ? new Date(task.startDate)
      : null
  const Icon = active ? Pause : Play
  return (
    <View
      style={[s.card, { paddingVertical: 12, gap: 8, backgroundColor: c.card }]}
    >
      <View style={[s.row, { gap: 8 }]}>
        <View
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: dots[Math.max(0, workspace) % dots.length],
          }}
        />
        <Text numberOfLines={1} style={[s.small, { flex: 1, color: c.muted }]}>
          {board.workspaces[workspace]?.name ?? 'Workspace'}
        </Text>
        <View
          style={{
            borderRadius: 99,
            paddingHorizontal: 10,
            paddingVertical: 4,
            backgroundColor: 'transparent',
          }}
        >
          <Text
            style={{
              fontFamily: 'InterMedium',
              fontSize: 12,
              color: colors?.[c.dark ? 3 : 1] ?? c.ink,
            }}
          >
            {priority[0].toUpperCase() + priority.slice(1).toLowerCase()}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Actions for ' + task.title}
          onPress={actions}
          style={[
            s.circle,
            { marginVertical: -8, marginRight: -8, width: 44, height: 44 },
          ]}
        >
          <Ellipsis size={20} color={c.ink} />
        </Pressable>
      </View>
      <View style={[s.row, { gap: 12 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={task.title}
          onPress={open}
          onLongPress={actions}
          style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
        >
          <Text
            style={[
              s.title,
              {
                color: completed ? c.muted : c.ink,
                textDecorationLine: completed ? 'line-through' : 'none',
              },
            ]}
          >
            {task.title}
          </Text>
          {!!task.description && (
            <Text
              numberOfLines={2}
              style={{
                fontFamily: 'Inter',
                fontSize: 14,
                lineHeight: 20,
                color: c.muted,
                marginTop: 2,
              }}
            >
              {task.description}
            </Text>
          )}
        </Pressable>
        {completed ? (
          <View style={s.circle} accessible accessibilityLabel="Completed">
            <CircleCheck size={24} color={c.ok} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={disabled}
            accessibilityLabel={
              (active ? 'Pause: ' : 'Start focus: ') + task.title
            }
            onPress={focus}
            style={[
              s.circle,
              {
                backgroundColor: active ? c.accent : c.raise,
                opacity: disabled ? 0.45 : 1,
              },
            ]}
          >
            <Icon
              size={18}
              color={active ? c.on : available ? c.muted : c.ink}
            />
          </Pressable>
        )}
      </View>
      {!completed && available && (
        <Text style={[s.small, { color: c.warn }]}>
          Available{' '}
          {available.toLocaleString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
      )}
      {!completed && (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={'Planned time used for ' + task.title}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}
          style={{ flexDirection: 'row', gap: 4 }}
        >
          {Array.from({ length: 16 }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 4,
                backgroundColor:
                  i < Math.round(percent * 0.16) ? c.accent : c.raise,
              }}
            />
          ))}
        </View>
      )}
      <View style={[s.between, { flexWrap: 'wrap' }]}>
        <View style={s.row}>
          <Clock size={15} color={c.muted} />
          <Text style={[s.small, { color: c.muted }]}>
            {duration(seconds)}
            {planned ? ' of ' + duration(planned) : ''}
          </Text>
        </View>
        <View style={s.row}>
          <CalendarDays size={15} color={c.muted} />
          <Text style={[s.small, { color: c.muted }]}>
            {task.deadlineDate
              ? new Date(task.deadlineDate).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })
              : 'No deadline'}
          </Text>
        </View>
      </View>
    </View>
  )
}
