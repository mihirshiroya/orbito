import { useState, type ReactNode } from 'react'
import { router } from 'expo-router'
import { Pressable, View, Text, StyleSheet } from 'react-native'
import {
  CalendarDays,
  ChartColumn,
  Clock,
  ListChecks,
  Target,
  Timer,
  CircleCheck,
  Circle,
  Activity,
} from 'lucide-react-native'
import {
  formatValue,
  metricValues,
  type ComparisonMode,
} from '../../../../Frontend/src/components/Ui/analytics-data'
import { api, useSession } from '../../src/session'
import { useResource } from '../../src/resource'
import { Action, Screen, Heading, Body, Feedback, useTheme } from '../../src/ui'
import { Trends, FocusGrid } from '../../src/overview-charts'
import { dayKey } from '../../src/calendar'
import type { Task } from '../../src/api'

const icons = { focus: Clock, tasks: ListChecks, rate: Target, sessions: Timer }
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 16, fontFamily: 'Outfit' },
  label: { fontSize: 14, fontFamily: 'InterMedium' },
  section: { gap: 14, paddingTop: 20, borderTopWidth: 1 },
  button: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    padding: 6,
  },
})
function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useTheme()
  return (
    <View style={[s.section, { borderColor: c.border }]}>
      <Text
        accessibilityRole="header"
        style={[s.title, { color: c['text-primary'] }]}
      >
        {title}
      </Text>
      {children}
    </View>
  )
}
const done = (t: Task) => t.status === 'COMPLETED' || t.completedAt != null
function deadline(time: number, now: Date) {
  const days = Math.round(
    (Date.parse(dayKey(new Date(time))) - Date.parse(dayKey(now))) / 86400000,
  )
  return days === 0
    ? 'Due today'
    : Math.abs(days) +
        (Math.abs(days) === 1 ? ' day' : ' days') +
        (days < 0 ? ' overdue' : ' left')
}
function TodayTasks({ now }: { now: Date }) {
  const { data, error, reload } = useResource('board', api!.board)
  const c = useTheme()
  const today = dayKey(now)
  const tasks =
    data?.tasks.filter((t) => {
      const day = dayKey(new Date(t.startDate ?? t.deadlineDate ?? t.createdAt))
      return (
        day === today ||
        (day < today &&
          (!done(t) ||
            (t.completedAt != null &&
              dayKey(new Date(t.completedAt)) === today)))
      )
    }) ?? []
  const completed = tasks.filter(done).length
  const percent = tasks.length
    ? Math.round((100 * completed) / tasks.length)
    : 0
  return (
    <Section title="Today’s tasks">
      {error ? (
        <>
          <Body>{error}</Body>
          <Action title="Retry tasks" onPress={reload} />
        </>
      ) : !data ? (
        <Body>Loading tasks…</Body>
      ) : null}
      {data && !tasks.length && <Body>No tasks scheduled for today.</Body>}
      {!!tasks.length && (
        <>
          <Body>
            {completed} of {tasks.length} complete · {percent}%
          </Body>
          <View
            style={{ height: 6, backgroundColor: c.border, borderRadius: 3 }}
          >
            <View
              style={{
                height: 6,
                width: `${percent}%`,
                backgroundColor: c.primary,
                borderRadius: 3,
              }}
            />
          </View>
          {tasks.map((t) => {
            const complete = done(t)
            const Icon = complete ? CircleCheck : Circle
            return (
              <Pressable
                key={t.id}
                disabled={complete}
                accessibilityRole={complete ? 'text' : 'button'}
                onPress={() =>
                  router.push({
                    pathname: '/details',
                    params: { taskId: t.id },
                  })
                }
                style={[s.row, { minHeight: 48 }]}
              >
                <Icon
                  size={19}
                  color={complete ? c.primary : c['text-secondary']}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      s.label,
                      {
                        color: c['text-primary'],
                        textDecorationLine: complete ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {t.title}
                  </Text>
                  <Body>
                    {[
                      t.priority || 'Normal',
                      complete
                        ? 'Completed'
                        : t.deadlineDate != null
                          ? deadline(t.deadlineDate, now)
                          : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Body>
                </View>
              </Pressable>
            )
          })}
        </>
      )}
    </Section>
  )
}
function Dashboard() {
  const { account } = useSession()
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
  const [mode, setMode] = useState<ComparisonMode>('today')
  const today = mode === 'today'
  const c = useTheme()
  const ink = c['text-primary']
  const now = new Date()
  const hour = now.getHours()
  const greeting =
    hour < 12
      ? 'morning'
      : hour < 17
        ? 'afternoon'
        : hour < 21
          ? 'evening'
          : 'night'
  return (
    <>
      <View style={{ gap: 5 }}>
        <Body>
          {now.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
          })}
        </Body>
        <Heading>
          Good {greeting}, {account?.user.firstName || 'there'}
        </Heading>
        <Body>A clear view of your focus, tasks, and progress.</Body>
      </View>
      <View
        accessibilityRole="tablist"
        style={[
          s.row,
          { backgroundColor: c.surface, padding: 4, borderRadius: 14 },
        ]}
      >
        {(['today', 'week'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
            onPress={() => setMode(m)}
            style={[
              s.button,
              {
                backgroundColor: m === mode ? c['text-primary'] : 'transparent',
              },
            ]}
          >
            <Text style={[s.label, { color: m === mode ? c.canvas : ink }]}>
              {m === 'today' ? 'Today' : 'This week'}
            </Text>
          </Pressable>
        ))}
      </View>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      ) : !data ? (
        <Feedback kind="loading" message="Loading overview…" />
      ) : null}
      {data && (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {data.metrics.map((metric) => {
              const { current, previous, delta } = metricValues(metric, mode)
              const Icon = icons[metric.key] ?? Activity
              return (
                <View
                  key={metric.key}
                  style={{ flexGrow: 1, flexBasis: '44%', gap: 5 }}
                >
                  <View style={[s.row, { gap: 5 }]}>
                    <Icon size={16} color={c['text-secondary']} />
                    <Text style={[s.label, { flex: 1, color: ink }]}>
                      {metric.label}
                    </Text>
                  </View>
                  <Heading>{formatValue(metric, current)}</Heading>
                  <Body>
                    <Text style={{ color: delta > 0 ? c.primary : ink }}>
                      {delta > 0 ? '+' : ''}
                      {delta}%
                    </Text>{' '}
                    vs {formatValue(metric, previous)}{' '}
                    {today ? 'yesterday' : 'last week'}
                  </Body>
                </View>
              )
            })}
          </View>
          <Section title="Focus time trends">
            <Body>{today ? 'Focus time by hour' : 'Focus time by day'}</Body>
            <Trends key={mode} data={data} mode={mode} />
          </Section>
        </>
      )}
      <View style={s.row}>
        {(
          [
            ['Calendar', '/calendar', CalendarDays],
            ['Reports', '/reports', ChartColumn],
          ] as const
        ).map(([label, path, Icon]) => (
          <Pressable
            accessibilityRole="link"
            key={path}
            onPress={() => router.push(path)}
            style={[s.button, { borderColor: c.border, borderWidth: 1 }]}
          >
            <Icon size={18} color={c.primary} />
            <Text style={[s.label, { color: c.primary }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <TodayTasks now={now} />
      {data && (
        <>
          <Section title="Recent activity">
            {data.activity.length > 0 && (
              <Body>
                {data.activity.length} recent{' '}
                {data.activity.length === 1 ? 'update' : 'updates'}
              </Body>
            )}
            {!data.activity.length && <Body>No recent activity yet.</Body>}
            {data.activity.map((item) => {
              const Icon =
                item.kind === 'completed'
                  ? CircleCheck
                  : item.kind === 'focus'
                    ? Timer
                    : Activity
              return (
                <View key={item.id} style={s.row}>
                  <Icon size={18} color={c.primary} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[s.label, { color: ink }]}>{item.text}</Text>
                    <Body>
                      {[item.meta, item.ago].filter(Boolean).join(' · ')}
                    </Body>
                  </View>
                </View>
              )
            })}
          </Section>
          <Section title={today ? 'Daily heatmap' : 'Weekly heatmap'}>
            <FocusGrid key={mode} data={data} mode={mode} />
          </Section>
        </>
      )}
    </>
  )
}
export default function Overview() {
  return (
    <Screen gutter={20}>
      <Dashboard />
    </Screen>
  )
}
