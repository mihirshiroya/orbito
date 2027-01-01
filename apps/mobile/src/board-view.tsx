import { timerGuard } from './api'
import {
  newTask,
  newWorkspace,
  temporaryId,
  reorder,
  transition,
  removeItem,
} from './optimistic'
import { OrderList } from './reorder'
import { router } from 'expo-router'
import { useBoardRefresh } from './monitor'
import { useState, useRef } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import type { Task, Review } from './api'
import { DayReview } from './day-review'
import { api } from './session'
import { useResource } from './resource'
import { Feedback, Screen } from './ui'

const groups = [
  ['TODO', 'To do'],
  ['IN_PROGRESS', 'In progress'],
  ['ON_HOLD', 'On hold'],
  ['COMPLETED', 'Completed'],
]

import {
  Text,
  Alert,
  TextInput,
  Image,
  Modal,
  KeyboardAvoidingView,
  RefreshControl,
  useColorScheme,
  useWindowDimensions,
  StatusBar,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Search, X, ChevronDown } from 'lucide-react-native'
import { Dock, FocusPill } from './home-navigation'
import { homeColors, s } from './home-style'
import { TaskCard } from './kanban-card'

function periodFilter(period: string) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  if (period === 'Month') start.setDate(1)
  const end = new Date(start)
  if (period === 'Month') end.setMonth(end.getMonth() + 1)
  else end.setDate(end.getDate() + (period === 'Week' ? 8 : 1))
  return (task: Task) => {
    const done = task.status === 'COMPLETED'
    const date =
      (done ? task.completedAt : null) ?? task.startDate ?? task.createdAt
    return (
      date == null ||
      (date < end.getTime() && (!done || date >= start.getTime()))
    )
  }
}

export function BoardView({ workspaceId }: { workspaceId?: string }) {
  const { data, error, reload, mutate, pending, offline } = useResource(
    'board',
    api!.board,
  )
  useBoardRefresh(reload)

  const [review, setReview] = useState<Review>()

  const [selected, select] = useState(workspaceId ?? '')

  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('')
  const [panel, show] = useState<
    'menu' | 'task' | 'delete' | 'create' | 'workspace'
  >()
  const [targetId, target] = useState('')
  const [query, search] = useState('')
  const [period, setPeriod] = useState('Week')
  const [status, setStatus] = useState('TODO')
  const base = homeColors(useColorScheme() === 'dark')
  const c = base
  const phone = useWindowDimensions().width < 768
  const scroll = useRef<ScrollView>(null)
  if (review)
    return (
      <DayReview
        day={review}
        done={() => setReview(undefined)}
        error={error}
        pending={pending}
        offline={offline}
        mutate={mutate}
        reload={reload}
      />
    )
  const current = data?.workspaces.find((w) => w.id === selected)
  if (workspaceId && data && !current)
    return (
      <Screen title="Workspace" back={() => router.back()}>
        <Feedback kind="error" message="Workspace unavailable" />
      </Screen>
    )
  const destination = current ?? data?.workspaces[0]
  const all = data?.tasks ?? []
  const active = all.find((t) => t.id === data?.activeSession?.taskId)
  const task = all.find((t) => t.id === targetId)
  const locked = pending || offline
  const term = query.trim().toLowerCase()
  const visible = all
    .filter(periodFilter(period))
    .filter(
      (t) =>
        (!current || t.workspaceId === current.id) &&
        [t.title, t.description, t.priority, t.status.replace('_', ' ')].some(
          (v) => v?.toLowerCase().includes(term),
        ),
    )
  const cards = visible.filter((t) => t.status === status)
  const column = all.filter(
    (t) => t.workspaceId === task?.workspaceId && t.status === task?.status,
  )
  const list = column.filter((t) => visible.includes(t))
  const index = list.findIndex((t) => t.id === targetId)
  const ids = list.map((t) => t.id)
  function saveOrder(next: string[]) {
    if (!task) return
    // Keep filtered-out tasks in their original slots.
    const order = column.map((t) => t.id)
    const shown = new Set(ids)
    let i = 0
    const merged = order.map((id) => (shown.has(id) ? next[i++] : id))
    return mutate(
      (token) =>
        api!.reorderTasks(token, task.workspaceId, task.status, merged, order),
      reorder(merged),
    )
  }
  const close = () => show(undefined)
  const inspect = (t: Task) => {
    target(t.id)
    show('task')
  }
  async function focus(t: Task) {
    if (!data?.dayActive && active !== t) {
      show('menu')
      return
    }
    const running = t === active
    if (!running && t.startDate && t.startDate > Date.now()) {
      Alert.alert(
        'Task unavailable',
        'Available ' + new Date(t.startDate).toLocaleString(),
      )
      return
    }
    if (!running && active) {
      Alert.alert(
        'Another task is active',
        'Pause it before starting a new task.',
      )
      return
    }
    const action = running ? 'hold' : 'start'
    const to = running ? 'ON_HOLD' : 'IN_PROGRESS'
    setStatus(to)
    close()
    if (
      !(await mutate(
        (token) => api!.taskAction(token, t.id, action, timerGuard(data, t)),
        transition(t.id, action),
      ))
    )
      setStatus((prev) => (prev === to ? status : prev))
  }
  const chip = (
    label: string,
    on: boolean,
    press: () => void,
    count?: number,
  ) => (
    <Pressable
      key={label}
      accessibilityRole={count == null ? 'button' : 'tab'}
      accessibilityState={{ selected: on }}
      onPress={press}
      style={[
        s.row,
        {
          minHeight: 38,
          paddingHorizontal: 10,
          borderRadius: 24,
          backgroundColor: on ? c.ink : c.card,
        },
      ]}
    >
      <Text style={[s.label, { fontSize: 13, color: on ? c.bg : c.ink }]}>
        {label}
      </Text>
      {count != null && (
        <Text
          style={[
            s.small,
            { opacity: 0.7, fontSize: 13, color: on ? c.bg : c.ink },
          ]}
        >
          {count}
        </Text>
      )}
    </Pressable>
  )
  const button = (
    label: string,
    press: () => void,
    disabled = false,
    primary = false,
    accessibilityLabel = label,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={press}
      style={[
        s.button,
        {
          backgroundColor: primary ? base.ink : base.card,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      <Text style={[s.label, { color: primary ? base.bg : base.ink }]}>
        {label}
      </Text>
    </Pressable>
  )
  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    numeric = false,
  ) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={base.muted}
      value={value}
      keyboardType={numeric ? 'number-pad' : 'default'}
      onChangeText={(v) => set(numeric ? v.replace(/\D/g, '') : v)}
      style={[
        s.label,
        {
          color: base.ink,
          backgroundColor: base.card,
          minHeight: 56,
          paddingHorizontal: 16,
          borderRadius: 14,
        },
      ]}
    />
  )
  const menu = () => show('menu')
  const create = () => show(destination ? 'create' : 'workspace')
  const filtered = !!term || !!all.length
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: base.bg }}
    >
      <StatusBar barStyle={base.dark ? 'light-content' : 'dark-content'} />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={reload} />
        }
      >
        <View style={[s.between, { padding: 16, paddingBottom: 20 }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Board options"
            onPress={menu}
            style={{ flex: 1 }}
          >
            <View style={s.row}>
              <Text
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  fontFamily: 'EntryDisplay',
                  fontSize: 28,
                  color: base.ink,
                }}
              >
                {workspaceId ? current?.name : 'Kanban'}
              </Text>
              <ChevronDown size={16} color={base.muted} />
            </View>
            <Text
              numberOfLines={1}
              style={[s.small, { fontSize: 14, color: base.muted }]}
            >
              {workspaceId
                ? current?.description || 'Workspace'
                : (current?.name ?? 'Tasks from all your workspaces')}
            </Text>
          </Pressable>
          {workspaceId && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Create task"
              style={[s.circle, { backgroundColor: base.ink }]}
              onPress={create}
            >
              <Text style={{ fontSize: 26, color: base.bg }}>+</Text>
            </Pressable>
          )}
          {!workspaceId && active && data?.activeSession && (
            <FocusPill task={active} session={data.activeSession} c={base} />
          )}
        </View>
        <View
          style={[
            s.sheet,
            { flexGrow: 1, backgroundColor: c.sheet, paddingBottom: 128 },
          ]}
        >
          <View
            style={[
              s.row,
              {
                height: 48,
                paddingHorizontal: 16,
                borderRadius: 99,
                backgroundColor: c.card,
                gap: 10,
              },
            ]}
          >
            <Search size={20} color={c.muted} />
            <TextInput
              accessibilityLabel="Search tasks"
              placeholder="Search tasks..."
              placeholderTextColor={c.muted}
              style={{
                flex: 1,
                fontFamily: 'Inter',
                fontSize: 16,
                color: c.ink,
                height: 48,
              }}
              value={query}
              onChangeText={search}
            />
            {!!query && (
              <Pressable
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => search('')}
              >
                <X color={c.ink} size={20} />
              </Pressable>
            )}
          </View>
          <View style={[s.row, { marginVertical: 4 }]}>
            <Text style={[s.small, { flex: 1, fontSize: 14, color: c.muted }]}>
              Time range
            </Text>
            {['Day', 'Week', 'Month'].map((p) =>
              chip(p, p === period, () => setPeriod(p)),
            )}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0, marginHorizontal: -16, marginBottom: 8 }}
            contentContainerStyle={[s.row, { paddingHorizontal: 16 }]}
          >
            {groups.map(([key, label]) =>
              chip(
                label,
                key === status,
                () => setStatus(key),
                visible.filter((t) => t.status === key).length,
              ),
            )}
          </ScrollView>
          {(error || offline) && (
            <Pressable
              onPress={reload}
              style={[s.card, { backgroundColor: c.card }]}
            >
              <Text style={[s.label, { color: c.bad }]}>
                {error || 'Sync paused'} · Try again
              </Text>
            </Pressable>
          )}
          {!data &&
            !error &&
            [1, 2, 3].map((i) => (
              <View
                key={i}
                accessibilityLabel="Loading tasks"
                style={{
                  height: 178,
                  borderRadius: 19,
                  backgroundColor: c.card,
                }}
              />
            ))}
          {data &&
            cards.map((t) => (
              <TaskCard
                key={t.id}
                board={data}
                task={t}
                disabled={locked}
                c={c}
                open={() =>
                  !t.id.startsWith('pending:') &&
                  router.push({
                    pathname: '/details',
                    params: { taskId: t.id },
                  })
                }
                actions={() => {
                  if (!t.id.startsWith('pending:')) inspect(t)
                }}
                focus={() => focus(t)}
              />
            ))}
          {data && !cards.length && (
            <View
              style={{ alignItems: 'center', paddingVertical: 24, gap: 12 }}
            >
              <Image
                resizeMode="contain"
                style={{ width: 180, height: 144 }}
                source={
                  filtered
                    ? require('../assets/kanban-no-results.png')
                    : require('../assets/kanban-checklist.png')
                }
              />
              <Text style={[s.title, { color: c.ink }]}>
                {term
                  ? 'No tasks match your search.'
                  : filtered
                    ? 'No tasks in this column'
                    : 'No tasks yet'}
              </Text>
              {!filtered && (
                <Text
                  style={[s.label, { color: c.muted, textAlign: 'center' }]}
                >
                  Create your first task and your progress from start to finish
                  will show up here.
                </Text>
              )}
              {term
                ? chip('Clear search', true, () => search(''))
                : chip(
                    destination ? 'Add task' : 'Choose a workspace',
                    true,
                    create,
                  )}
            </View>
          )}
        </View>
      </ScrollView>
      {(phone || workspaceId) && (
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
          <Dock
            home={() => router.push('/overview')}
            kanban={
              workspaceId
                ? () => router.navigate('/kanban')
                : () => scroll.current?.scrollTo({ y: 0 })
            }
            more={() => router.push('/menu')}
          />
        </SafeAreaView>
      )}
      {data && panel && (
        <Modal transparent animationType="slide" onRequestClose={close}>
          <KeyboardAvoidingView
            behavior="padding"
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: '#0008',
            }}
          >
            <Pressable
              style={{ flex: 1 }}
              accessibilityLabel="Dismiss"
              onPress={close}
            />
            <View
              style={[
                s.sheet,
                {
                  backgroundColor: base.sheet,
                  maxHeight: '90%',
                  paddingBottom: 36,
                },
              ]}
            >
              <View style={s.between}>
                <Text
                  style={[
                    s.title,
                    { flex: 1, color: base.ink, fontSize: 22, lineHeight: 28 },
                  ]}
                >
                  {panel === 'menu'
                    ? 'More'
                    : panel === 'workspace'
                      ? 'Create workspace'
                      : panel === 'create'
                        ? 'Create task'
                        : panel === 'delete'
                          ? 'Delete task?'
                          : task?.title}
                </Text>
                <Pressable
                  accessibilityLabel="Close"
                  onPress={close}
                  style={[s.circle, { backgroundColor: base.card }]}
                >
                  <X color={base.ink} />
                </Pressable>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 10 }}
              >
                {!!error && <Feedback kind="error" message={error} />}
                {panel === 'menu' && (
                  <>
                    {button('Add task', create, locked, true)}
                    {button(
                      data.dayActive ? 'End day' : 'Start day',
                      async () => {
                        if (
                          await mutate(async (token) => {
                            if (!data.dayActive)
                              return api!.startDay(token, data.dayVersion)
                            const day = await api!.endDay(
                              token,
                              data.activeSession?.id ?? '',
                              data.dayVersion,
                            )
                            setReview(day)
                          })
                        )
                          close()
                      },
                      locked,
                    )}
                    {!workspaceId &&
                      button(
                        'Create workspace',
                        () => show('workspace'),
                        locked,
                      )}
                    {current &&
                      button('Workspace settings', () => {
                        close()
                        router.push({
                          pathname: '/details',
                          params: { workspaceId: current.id },
                        })
                      })}
                  </>
                )}
                {!workspaceId && (panel === 'menu' || panel === 'create') && (
                  <>
                    <Text style={[s.label, { color: base.muted }]}>
                      Workspace
                    </Text>
                    <View style={[s.row, { flexWrap: 'wrap' }]}>
                      {panel === 'menu' &&
                        chip('All workspaces', !current, () => {
                          select('')
                          close()
                        })}
                      {data.workspaces.map((w) =>
                        chip(
                          w.name,
                          w.id ===
                            (panel === 'menu' ? current : destination)?.id,
                          () => {
                            select(w.id)
                            if (panel === 'menu') close()
                          },
                        ),
                      )}
                    </View>
                  </>
                )}
                {panel === 'menu' &&
                  (
                    [
                      ['Workspaces', '/workspaces'],
                      ['Profile', '/profile'],
                      ['Reports', '/reports'],
                      ['Preferences', '/preferences'],
                      ['Security', '/security'],
                    ] as const
                  ).map(([label, path]) => (
                    <View key={path}>
                      {button(label, () => {
                        close()
                        router.push(path)
                      })}
                    </View>
                  ))}
                {panel === 'workspace' && (
                  <>
                    {field('Workspace name', name, setName)}
                    {button(
                      'Create workspace',
                      async () => {
                        const draftId = temporaryId()
                        const label = name.trim()
                        select(draftId)
                        show('create')
                        if (
                          await mutate(
                            async (token) => {
                              const result = await api!.newWorkspace(
                                token,
                                label,
                              )
                              select(result.data.workspace.id)
                              return result
                            },
                            newWorkspace(label, draftId),
                          )
                        )
                          setName('')
                        else {
                          select(selected)
                          show('workspace')
                        }
                      },
                      locked || !name.trim(),
                      true,
                    )}
                  </>
                )}
                {panel === 'create' && destination && (
                  <>
                    {field('Title', title, setTitle)}
                    {field('Planned minutes', minutes, setMinutes, true)}
                    {button(
                      'Create task',
                      async () => {
                        const text = title.trim()
                        const planned = Number(minutes)
                        close()
                        search('')
                        setStatus('TODO')
                        if (
                          await mutate(
                            (token) =>
                              api!.newTask(
                                token,
                                destination.id,
                                text,
                                planned,
                              ),
                            newTask(destination.id, text, planned),
                          )
                        ) {
                          setTitle('')
                          setMinutes('')
                        } else {
                          setStatus(status)
                          search(query)
                          show('create')
                        }
                      },
                      locked || !title.trim(),
                      true,
                    )}
                  </>
                )}
                {task && panel === 'task' && (
                  <>
                    {!!task.description && (
                      <Text style={[s.label, { color: base.muted }]}>
                        {task.description}
                      </Text>
                    )}
                    {task.status !== 'COMPLETED' && (
                      <>
                        {button(
                          active === task
                            ? 'Pause'
                            : data.dayActive
                              ? 'Start focus'
                              : 'Start day to focus',
                          () => focus(task),
                          locked,
                          true,
                        )}
                        {button('Edit task', () => {
                          close()
                          router.push({
                            pathname: '/details',
                            params: { taskId: task.id, edit: '1' },
                          })
                        })}
                        {button(
                          'Complete',
                          async () => {
                            close()
                            setStatus('COMPLETED')
                            if (
                              !(await mutate(
                                (token) =>
                                  api!.taskAction(
                                    token,
                                    task.id,
                                    'complete',
                                    timerGuard(data, task),
                                  ),
                                transition(task.id, 'complete'),
                              ))
                            )
                              setStatus(status)
                          },
                          locked,
                        )}
                        {button('Delete task', () => show('delete'), locked)}
                      </>
                    )}
                    {index >= 0 && ids.length > 1 && (
                      <>
                        {[-1, 1].map((delta) => {
                          const label = delta < 0 ? 'Move up' : 'Move down'
                          const to = index + delta
                          return (
                            <View key={label}>
                              {button(
                                label,
                                () => {
                                  const next = [...ids]
                                  next.splice(index, 1)
                                  next.splice(to, 0, task.id)
                                  saveOrder(next)
                                },
                                locked || !ids[to],
                                false,
                                label + ': ' + task.title,
                              )}
                            </View>
                          )
                        })}
                        <OrderList
                          key={JSON.stringify(ids)}
                          tasks={list}
                          disabled={locked}
                          save={saveOrder}
                        />
                      </>
                    )}
                  </>
                )}
                {task && panel === 'delete' && (
                  <>
                    <Text style={[s.label, { color: base.ink }]}>
                      Delete “{task.title}”? This cannot be undone.
                    </Text>
                    {button(
                      'Delete task',
                      async () => {
                        close()
                        await mutate(
                          (token) =>
                            api!.removeTask(
                              token,
                              task.id,
                              data?.activeSession?.id ?? '',
                            ),
                          removeItem(task.id),
                        )
                      },
                      locked,
                      true,
                    )}
                    {button('Cancel', () => show('task'))}
                  </>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </SafeAreaView>
  )
}
