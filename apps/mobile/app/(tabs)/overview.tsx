import { useRef, useState } from 'react'
import {
  Image,
  Appearance,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { router } from 'expo-router'
import { CircleCheck, CircleDashed, X } from 'lucide-react-native'
import type { ComparisonMode } from '../../../../Frontend/src/components/Ui/analytics-data'
import { api, useSession } from '../../src/session'
import { useResource } from '../../src/resource'
import { useBoardRefresh } from '../../src/monitor'
import { Trends, FocusGrid } from '../../src/overview-charts'
import { Metrics } from '../../src/home-metrics'
import { Header, Dock, FocusPill } from '../../src/home-navigation'
import { homeColors, s, type Palette } from '../../src/home-style'
import { dayKey } from '../../src/calendar'
import type { Task, Dashboard } from '../../src/api'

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
function priorityColors(priority: string, dark: boolean) {
  switch (priority.toUpperCase()) {
    case 'URGENT':
      return dark ? ['#321145', '#d8b4fe'] : ['#f3e8ff', '#6b21a8']
    case 'HIGH':
      return dark ? ['#3b1212', '#fca5a5'] : ['#fee2e2', '#b91c1c']
    case 'MEDIUM':
      return dark ? ['#35260a', '#facc15'] : ['#fef9c3', '#854d0e']
    case 'LOW':
      return dark ? ['#0c2d19', '#4ade80'] : ['#dcfce7', '#15803d']
    default:
      return dark ? ['#292929', '#f5f5f2'] : ['#ffffff', '#151514']
  }
}

function TodayTasks({
  items,
  c,
  hasWorkspace,
}: {
  items: Task[]
  c: Palette
  hasWorkspace: boolean
}) {
  const now = new Date()
  const today = dayKey(now)
  const tasks = items.filter((t) => {
    const day = dayKey(new Date(t.startDate ?? t.deadlineDate ?? t.createdAt))
    return (
      day === today ||
      (day < today &&
        (!done(t) ||
          (t.completedAt != null && dayKey(new Date(t.completedAt)) === today)))
    )
  })
  const completed = tasks.filter(done).length
  const percent = tasks.length
    ? Math.round((100 * completed) / tasks.length)
    : 0
  return (
    <View style={[s.card, { backgroundColor: c.card }]}>
      <View style={[s.between, { flexWrap: 'wrap', minHeight: 32 }]}>
        <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>
          Today’s tasks
        </Text>
        {!!tasks.length && (
          <Text style={[s.small, { color: c.muted }]}>
            {completed} of {tasks.length} complete
          </Text>
        )}
      </View>
      {!tasks.length ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 16 }}>
          <Image
            source={require('../../assets/home-empty.png')}
            style={{ width: 108, height: 108, borderRadius: 54 }}
          />
          <Text style={[s.label, { color: c.ink }]}>No tasks for today</Text>
          <Text style={[s.small, { color: c.muted }]}>
            You don’t have any tasks scheduled for today.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/kanban')}
            style={[s.button, { backgroundColor: c.ink }]}
          >
            <Text style={[s.label, { color: c.bg }]}>
              {hasWorkspace ? 'Open Kanban' : 'Create a workspace'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Today’s task completion"
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            style={{ backgroundColor: c.raise, height: 4, borderRadius: 5 }}
          >
            <View
              style={{
                backgroundColor: c.accent,
                height: 4,
                borderRadius: 5,
                width: `${percent}%`,
              }}
            />
          </View>
          <View>
            {tasks.map((t, i) => {
              const complete = done(t)
              const Icon = complete ? CircleCheck : CircleDashed
              const priority = t.priority || 'Normal'
              const [backgroundColor, color] = priorityColors(priority, c.dark)
              const due = complete
                ? 'Completed'
                : t.deadlineDate != null
                  ? deadline(t.deadlineDate, now)
                  : null
              return (
                <Pressable
                  key={t.id}
                  accessibilityRole={complete ? 'text' : 'button'}
                  disabled={complete}
                  onPress={() =>
                    router.push({
                      pathname: '/details',
                      params: { taskId: t.id },
                    })
                  }
                  style={[
                    s.row,
                    {
                      gap: 12,
                      minHeight: 64,
                      paddingVertical: 8,
                      borderTopWidth: i ? 1 : 0,
                      borderColor: c.line,
                    },
                  ]}
                >
                  <Icon size={22} color={complete ? c.ok : c.muted} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text
                      style={[
                        s.label,
                        {
                          fontSize: 15,
                          color: complete ? c.muted : c.ink,
                          textDecorationLine: complete
                            ? 'line-through'
                            : 'none',
                        },
                      ]}
                    >
                      {t.title}
                    </Text>
                    {!!due && (
                      <Text
                        style={[
                          s.small,
                          { color: due.includes('overdue') ? c.bad : c.muted },
                        ]}
                      >
                        {due}
                      </Text>
                    )}
                  </View>
                  <View
                    style={{
                      backgroundColor,
                      borderRadius: 99,
                      paddingVertical: 4,
                      paddingHorizontal: 10,
                    }}
                  >
                    <Text
                      style={{ fontFamily: 'InterMedium', fontSize: 12, color }}
                    >
                      {priority[0].toUpperCase() +
                        priority.slice(1).toLowerCase()}
                    </Text>
                  </View>
                </Pressable>
              )
            })}
          </View>
        </>
      )}
    </View>
  )
}

function ActivityList({
  items,
  c,
}: {
  items: Dashboard['activity']
  c: Palette
}) {
  if (!items.length)
    return (
      <Text style={[s.small, { color: c.muted }]}>No recent activity yet.</Text>
    )
  return (
    <View>
      {items.map((item, i) => {
        const last = i === items.length - 1
        return (
          <View
            key={item.id}
            style={{
              flexDirection: 'row',
              gap: 12,
              paddingBottom: last ? 0 : 20,
            }}
          >
            {!last && (
              <View
                style={{
                  position: 'absolute',
                  top: 12,
                  bottom: -12,
                  left: 5,
                  width: 2,
                  backgroundColor: c.line,
                }}
              />
            )}
            <View
              style={{
                width: 12,
                height: 12,
                marginTop: 5,
                borderRadius: 6,
                backgroundColor:
                  item.kind === 'completed'
                    ? c.ok
                    : item.kind === 'focus'
                      ? c.accent
                      : c.muted,
              }}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={{
                  fontFamily: 'Inter',
                  fontSize: 15,
                  lineHeight: 22,
                  color: c.ink,
                }}
              >
                {item.text}
              </Text>
              <Text style={[s.small, { color: c.muted }]}>
                {[item.meta, item.ago].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

function ResourceState({
  c,
  error,
  retry,
  tasks = false,
}: {
  c: Palette
  error: string
  retry: () => void
  tasks?: boolean
}) {
  if (error)
    return (
      <View style={[s.card, { backgroundColor: c.card }]}>
        <Text accessibilityRole="alert" style={[s.label, { color: c.bad }]}>
          {error}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={retry}
          style={[s.button, { backgroundColor: c.ink }]}
        >
          <Text style={[s.label, { color: c.bg }]}>
            {tasks ? 'Retry tasks' : 'Retry'}
          </Text>
        </Pressable>
      </View>
    )
  return (
    <View
      accessible
      accessibilityLabel={tasks ? 'Loading tasks…' : 'Loading overview…'}
      accessibilityState={{ busy: true }}
      style={{ gap: 8 }}
    >
      {(tasks ? [180] : [200, 150, 150]).map((height, i) => (
        <View
          key={i}
          style={{ height, backgroundColor: c.card, borderRadius: 19 }}
        />
      ))}
    </View>
  )
}

export default function Overview() {
  const { account } = useSession()
  const { data, error, reload } = useResource('dashboard', api!.dashboard)
  const board = useResource('board', api!.board)
  useBoardRefresh(board.reload)
  const [mode, setMode] = useState<ComparisonMode>('today')
  const [panel, setPanel] = useState(false)

  const session = board.data?.activeSession
  const running =
    session && board.data?.tasks.find((t) => t.id === session.taskId)
  const focus = data?.metrics.find((metric) => metric.key === 'focus')
  const system = useColorScheme()
  const c = homeColors(system === 'dark')
  const phone = useWindowDimensions().width < 768
  const scroll = useRef<ScrollView>(null)
  const names = [account?.user.firstName, account?.user.lastName]
    .map((n) => n?.trim())
    .filter(Boolean)
  const initials =
    names
      .map((n) => n?.[0])
      .join('')
      .toUpperCase() || 'O'
  const openActivity = () => setPanel(true)
  const close = () => setPanel(false)
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <Header
          name={names.join(' ') || 'there'}
          initials={initials}
          c={c}
          theme={() => Appearance.setColorScheme(c.dark ? 'light' : 'dark')}
          activity={openActivity}
          hasActivity={!!data?.activity.length}
        />
        <View
          style={[
            s.sheet,
            {
              flexGrow: 1,
              paddingBottom: phone ? 128 : 36,
              backgroundColor: c.sheet,
            },
          ]}
        >
          <View style={[s.between, { flexWrap: 'wrap' }]}>
            {focus && (
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Open reports"
                hitSlop={6}
                onPress={() => router.push('/reports')}
              >
                <Text style={[s.small, { color: c.muted }]}>{focus.label}</Text>
              </Pressable>
            )}
            <View
              accessibilityRole="tablist"
              accessibilityLabel="Time range"
              style={[s.row, { justifyContent: 'flex-end' }]}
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
                      minHeight: 36,
                      paddingHorizontal: 12,
                      backgroundColor: mode === m ? c.ink : c.card,
                    },
                  ]}
                >
                  <Text style={[s.label, { color: mode === m ? c.bg : c.ink }]}>
                    {m === 'today' ? 'Today' : 'This week'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {(error || !data) && (
            <ResourceState error={error} retry={reload} c={c} />
          )}
          {data && <Metrics data={data} board={board.data} mode={mode} c={c} />}
          {session && running && (
            <FocusPill expanded session={session} task={running} c={c} />
          )}
          {(board.error || !board.data) && (
            <ResourceState
              tasks
              error={board.error}
              retry={board.reload}
              c={c}
            />
          )}
          {board.data && (
            <TodayTasks
              hasWorkspace={!!board.data.workspaces?.length}
              items={board.data.tasks}
              c={c}
            />
          )}
          {data && (
            <>
              <Trends key={'trend' + mode} data={data} mode={mode} c={c} />
              <FocusGrid key={'grid' + mode} data={data} mode={mode} c={c} />
              <View style={[s.card, { backgroundColor: c.card }]}>
                <View style={s.between}>
                  <Text
                    accessibilityRole="header"
                    style={[s.title, { color: c.ink }]}
                  >
                    Recent activity
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={openActivity}
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={[s.label, { color: c.accent }]}>See all</Text>
                  </Pressable>
                </View>
                <ActivityList c={c} items={data.activity.slice(0, 4)} />
              </View>
            </>
          )}
          {!phone && (
            <View style={s.row}>
              {(['calendar', 'reports'] as const).map((path) => (
                <Pressable
                  key={path}
                  accessibilityRole="link"
                  style={[s.button, { backgroundColor: c.card }]}
                  onPress={() =>
                    router.push(path === 'calendar' ? '/calendar' : '/reports')
                  }
                >
                  <Text
                    style={[
                      s.label,
                      { color: c.ink, textTransform: 'capitalize' },
                    ]}
                  >
                    {path}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
      {phone && (
        <SafeAreaView
          pointerEvents="box-none"
          edges={{ bottom: 'maximum' }}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            paddingBottom: 8,
            backgroundColor: c.bg,
          }}
        >
          <View>
            <Dock
              home={() => scroll.current?.scrollTo({ y: 0 })}
              more={() => router.push('/menu')}
            />
          </View>
        </SafeAreaView>
      )}
      <Modal
        transparent
        visible={!!panel}
        onRequestClose={close}
        animationType="slide"
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: '#0009',
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            onPress={close}
            style={{ flex: 1 }}
          />
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            style={[
              s.sheet,
              { maxHeight: '85%', backgroundColor: c.sheet, paddingBottom: 20 },
            ]}
          >
            <View style={s.between}>
              <Text style={[s.title, { fontSize: 24, color: c.ink }]}>
                Recent activity
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={close}
                style={[s.circle, { backgroundColor: c.card }]}
              >
                <X size={20} color={c.ink} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 8, paddingVertical: 12 }}>
              {data ? (
                <>
                  <ActivityList c={c} items={data.activity} />
                  <Pressable
                    style={[s.button, { backgroundColor: c.card }]}
                    onPress={() => {
                      close()
                      router.push('/notifications')
                    }}
                  >
                    <Text style={[s.label, { color: c.ink }]}>
                      All notifications
                    </Text>
                  </Pressable>
                </>
              ) : (
                <ResourceState c={c} error={error} retry={reload} />
              )}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
