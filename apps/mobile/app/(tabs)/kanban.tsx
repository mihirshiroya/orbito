import { OrderList } from '../../src/reorder'
import { router } from 'expo-router'
import { useBoardRefresh } from '../../src/monitor'
import { useState, useEffect } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import type { Board, Task, Review } from '../../src/api'
import { api, useSession } from '../../src/session'
import { useResource } from '../../src/resource'
import {
  Screen,
  Action,
  Feedback,
  Field,
  Body,
  Card,
  Heading,
  useTheme,
} from '../../src/ui'

const groups = [
  ['TODO', 'To do'],
  ['IN_PROGRESS', 'In progress'],
  ['ON_HOLD', 'On hold'],
  ['COMPLETED', 'Completed'],
]

function Time({
  task,
  active,
}: {
  task: Task
  active: Board['activeSession']
}) {
  const [now, tick] = useState(Date.now)
  const c = useTheme()
  useEffect(() => {
    if (!active) return
    tick(Date.now())
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])
  const seconds =
    task.spentSeconds +
    (active
      ? Math.max(
          0,
          Math.floor(
            (now - active.startedAt - active.committedSeconds * 1000) / 1000,
          ),
        )
      : 0)
  const target = task.plannedDurationSeconds
  return (
    <View style={{ gap: 8 }}>
      <Body>
        {Math.floor(seconds / 60)}m {seconds % 60}s
        {target ? ' of ' + target / 60 + ' min' : ''}
      </Body>
      {target > 0 && (
        <View style={{ height: 8, borderRadius: 5, backgroundColor: c.border }}>
          <View
            style={{
              height: 8,
              borderRadius: 5,
              backgroundColor: c.primary,
              width: `${Math.min(100, (seconds / target) * 100)}%`,
            }}
          />
        </View>
      )}
    </View>
  )
}

function Workspace() {
  const { data, error, reload, mutate, pending, offline } = useResource(
    'board',
    api!.board,
  )
  useBoardRefresh(reload)
  const { load } = useSession()
  const [review, setReview] = useState<Review>()
  const [summary, setSummary] = useState<Review>()
  const [selected, select] = useState('')
  const [newSpace, adding] = useState(false)
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [minutes, setMinutes] = useState('')
  const [creating, create] = useState(false)
  const c = useTheme()
  if (!data)
    return error ? (
      <>
        <Feedback kind="error" message={error} />
        <Action title="Retry" onPress={reload} />
      </>
    ) : (
      <Feedback kind="loading" message="Loading tasks…" />
    )
  const current =
    data.workspaces.find((w) => w.id === selected) ?? data.workspaces[0]
  const tasks = data.tasks.filter((t) => t.workspaceId === current?.id)
  if (review)
    return (
      <Card>
        <Heading>Daily habits</Heading>
        {offline && <Action title="Refresh" onPress={reload} />}
        {review.habits.map((h) => (
          <Pressable
            disabled={pending || offline}
            key={h.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: h.checked }}
            style={{ minHeight: 48, justifyContent: 'center' }}
            onPress={() =>
              setReview({
                ...review,
                habits: review.habits.map((item) =>
                  item.id === h.id ? { ...item, checked: !item.checked } : item,
                ),
              })
            }
          >
            <Body>
              {h.checked ? '☑' : '☐'} {h.group === 'reduce' ? 'Avoided ' : ''}
              {h.name} · {h.count} days
            </Body>
          </Pressable>
        ))}
        {error ? <Feedback kind="error" message={error} /> : null}
        <Action
          title="Save and view summary"
          busy={pending}
          disabled={offline}
          onPress={async () => {
            if (
              await mutate((token) =>
                api!.habits(
                  token,
                  review.day,
                  review.habits.filter((h) => h.checked).map((h) => h.id),
                ),
              )
            ) {
              setSummary(review)
              setReview(undefined)
              void load().catch(() => {})
            }
          }}
        />
      </Card>
    )
  if (summary)
    return (
      <Card>
        <Heading>Today’s summary</Heading>
        <Body>
          {Math.floor(summary.seconds / 60)} min focused · {summary.sessions}{' '}
          sessions
        </Body>
        <Body>{summary.completed.length} completed tasks</Body>
        {summary.completed.map((text, i) => (
          <Body key={i}>{text}</Body>
        ))}
        <Action title="Done" onPress={() => setSummary(undefined)} />
      </Card>
    )
  return (
    <>
      <Heading>Kanban</Heading>
      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Refresh" onPress={reload} />
        </>
      ) : null}
      <Action
        title={data.dayActive ? 'End day' : 'Start day'}
        disabled={pending || offline}
        onPress={() =>
          mutate(async (token) => {
            if (!data.dayActive) return api!.startDay(token)
            const day = await api!.endDay(token)
            if (day.habits?.length) setReview(day)
            else setSummary(day)
          })
        }
      />
      <ScrollView
        horizontal
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {data.workspaces.map((w) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: w.id === current?.id }}
            key={w.id}
            onPress={() => select(w.id)}
            style={{
              padding: 14,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: w.id === current?.id ? c.primary : c.border,
            }}
          >
            <Body>{w.name}</Body>
          </Pressable>
        ))}
        <Pressable onPress={() => adding(!newSpace)} style={{ padding: 14 }}>
          <Body>+ Workspace</Body>
        </Pressable>
      </ScrollView>
      {(!current || newSpace) && (
        <Card>
          <Field label="Workspace name" value={name} onChangeText={setName} />
          <Action
            title="Create workspace"
            disabled={pending || offline || !name.trim()}
            onPress={async () => {
              if (
                await mutate(async (token) => {
                  const result = await api!.newWorkspace(token, name.trim())
                  select(result.data.workspace.id)
                })
              ) {
                setName('')
                adding(false)
              }
            }}
          />
        </Card>
      )}
      {current && (
        <>
          <Action
            title="Workspace settings"
            onPress={() =>
              router.push({
                pathname: '/details',
                params: { workspaceId: current.id },
              })
            }
          />
          <Action
            title={creating ? 'Cancel' : 'Add task'}
            onPress={() => create(!creating)}
          />
          {creating && (
            <Card>
              <Field label="Title" value={title} onChangeText={setTitle} />
              <Field
                label="Planned minutes"
                placeholder="0"
                keyboardType="number-pad"
                value={minutes}
                onChangeText={(v) => setMinutes(v.replace(/\D/g, ''))}
              />
              <Action
                title="Create task"
                disabled={pending || offline || !title.trim()}
                onPress={async () => {
                  if (
                    await mutate((token) =>
                      api!.newTask(
                        token,
                        current.id,
                        title.trim(),
                        Number(minutes),
                      ),
                    )
                  ) {
                    setTitle('')
                    setMinutes('')
                    create(false)
                  }
                }}
              />
            </Card>
          )}
          {groups.map(([status, label]) => {
            const list = tasks.filter((t) => t.status === status)
            const order = list.map((t) => t.id)
            const saveOrder = (ids: string[]) =>
              mutate((token) =>
                api!.reorderTasks(
                  token,
                  list[0].workspaceId,
                  status,
                  ids,
                  order,
                ),
              )
            return (
              <View key={status} style={{ gap: 12 }}>
                <Body>
                  {label} · {list.length}
                </Body>
                {list.length > 1 && (
                  <OrderList
                    key={JSON.stringify(order)}
                    tasks={list}
                    disabled={pending || offline}
                    save={saveOrder}
                  />
                )}
                {list.map((task, index) => {
                  function move(to: number) {
                    const ids = list.map((item) => item.id)
                    ids.splice(index, 1)
                    ids.splice(to, 0, task.id)
                    return saveOrder(ids)
                  }
                  const active =
                    data.activeSession?.taskId === task.id
                      ? data.activeSession
                      : null
                  return (
                    <Card key={task.id}>
                      <Heading>{task.title}</Heading>
                      {list.length > 1 && (
                        <View
                          style={{
                            flexDirection: 'row',
                            gap: 16,
                            flexWrap: 'wrap',
                          }}
                        >
                          {[-1, 1].map((offset) => {
                            const to = index + offset
                            const label = offset < 0 ? 'Move up' : 'Move down'
                            const disabled = pending || offline || !list[to]
                            return (
                              <Pressable
                                key={offset}
                                accessibilityRole="button"
                                accessibilityLabel={label + ': ' + task.title}
                                accessibilityState={{ disabled }}
                                disabled={disabled}
                                onPress={() => move(to)}
                                style={{
                                  minHeight: 44,
                                  justifyContent: 'center',
                                  opacity: disabled ? 0.4 : 1,
                                }}
                              >
                                <Body>{label}</Body>
                              </Pressable>
                            )
                          })}
                        </View>
                      )}
                      {task.deadlineDate && (
                        <Body>
                          Due {new Date(task.deadlineDate).toLocaleDateString()}
                        </Body>
                      )}
                      <Body>{task.priority.toLowerCase()} priority</Body>
                      {task.description ? (
                        <Body>{task.description}</Body>
                      ) : null}
                      {status !== 'COMPLETED' && (
                        <Action
                          title="Edit task"
                          onPress={() =>
                            router.push({
                              pathname: '/details',
                              params: { taskId: task.id },
                            })
                          }
                        />
                      )}
                      <Time task={task} active={active} />
                      {status !== 'COMPLETED' && (
                        <>
                          <Action
                            title={active ? 'Pause' : 'Start focus'}
                            disabled={
                              pending || offline || (!active && !data.dayActive)
                            }
                            onPress={() =>
                              mutate((token) =>
                                api!.taskAction(
                                  token,
                                  task.id,
                                  active ? 'hold' : 'start',
                                ),
                              )
                            }
                          />
                          <Action
                            title="Complete"
                            disabled={pending || offline}
                            onPress={() =>
                              mutate((token) =>
                                api!.taskAction(token, task.id, 'complete'),
                              )
                            }
                          />
                        </>
                      )}
                    </Card>
                  )
                })}
              </View>
            )
          })}
        </>
      )}
    </>
  )
}
export default function Kanban() {
  return (
    <Screen>
      <Workspace />
    </Screen>
  )
}
