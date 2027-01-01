import { updateTask, removeItem, type Patch } from '../src/optimistic'
import type { Board } from '../src/api'
import { Progress } from '../src/progress'
import { PickerField } from '../src/picker-field'
import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { api } from '../src/session'
import { useResource } from '../src/resource'
import {
  Screen,
  usePalette,
  Card,
  Heading,
  Action,
  Field,
  Body,
  Feedback,
  useTheme,
} from '../src/ui'
import { dayKey } from '../src/calendar'
import type { Task, Workspace } from '../src/api'

function close() {
  if (router.canGoBack()) router.back()
  else router.replace('/kanban')
}
function Select({
  label,
  options,
  current,
  set,
}: {
  label: string
  options: { name: string; id: string }[]
  current: string
  set: (id: string) => void
}) {
  const colors = useTheme()
  return (
    <View style={{ gap: 8 }}>
      <Body>{label}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {options.map(({ name, id }) => (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === current }}
            onPress={() => set(id)}
            style={{
              borderRadius: 24,
              minHeight: 48,
              padding: 12,
              borderWidth: 1,
              borderColor: current === id ? colors.primary : colors.border,
              backgroundColor: current === id ? colors.surface : colors.canvas,
            }}
          >
            <Body>{name}</Body>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

function Editor({
  task,
  workspace,
  spaces,
  sessionId,
  pending,
  mutate,
}: {
  task?: Task
  workspace: Workspace
  sessionId: string
  spaces: Workspace[]
  pending: boolean
  mutate: <R>(
    fn: (token: string) => Promise<R>,
    patch?: Patch<Board, R>,
  ) => Promise<boolean>
}) {
  const [original] = useState(task?.updatedAt)
  const [title, setTitle] = useState(task?.title ?? workspace.name)
  const [description, setDescription] = useState(
    (task ?? workspace).description ?? '',
  )
  const [priority, setPriority] = useState(task?.priority ?? 'MEDIUM')
  const [workspaceId, move] = useState(workspace.id)
  const [minutes, plan] = useState(
    String((task?.plannedDurationSeconds || 0) / 60),
  )
  const originalDate = task?.deadlineDate
    ? dayKey(new Date(task.deadlineDate))
    : ''
  const [date, setDate] = useState(originalDate)
  const deadline = date ? new Date(date + 'T23:59:59') : null
  const valid =
    !deadline || (!isNaN(deadline.getTime()) && dayKey(deadline) === date)
  const changed = original !== task?.updatedAt
  async function save() {
    let ok: boolean
    if (task) {
      const changes = {
        expectedUpdatedAt: original,
        title: title.trim(),
        description,
        priority,
        workspaceId,
        ...(Number(minutes) * 60 !== task.plannedDurationSeconds
          ? { plannedDurationSeconds: Math.round(Number(minutes) * 60) }
          : {}),
        ...(date !== originalDate
          ? { deadlineDate: deadline?.getTime() ?? null }
          : {}),
      }
      ok = await mutate(
        (t) => api!.editTask(t, task.id, changes),
        updateTask(task.id, changes),
      )
    } else {
      const changes = { name: title.trim(), description }
      ok = await mutate(
        (t) => api!.workspaceDetails(t, workspace.id, changes),
        (board) => ({
          ...board,
          workspaces: board.workspaces.map((w) =>
            w.id === workspace.id ? { ...w, ...changes } : w,
          ),
        }),
      )
    }
    if (ok) close()
  }
  function remove() {
    Alert.alert(
      task ? 'Delete task?' : 'Delete workspace?',
      task
        ? 'Delete “' + task.title + '” and its focus history?'
        : 'Delete “' +
            workspace.name +
            '” and all its tasks? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (
              await mutate(
                (t) =>
                  task
                    ? api!.removeTask(t, task.id, sessionId)
                    : api!.removeWorkspace(t, workspace.id, sessionId),
                removeItem(task?.id ?? workspace.id, !task),
              )
            )
              close()
          },
        },
      ],
    )
  }
  return (
    <Card>
      <Field
        label={task ? 'Title' : 'Name'}
        value={title}
        onChangeText={setTitle}
      />
      <Field
        label="Description"
        multiline
        value={description}
        onChangeText={setDescription}
      />
      {task && (
        <>
          <Select
            label="Workspace"
            options={spaces}
            current={workspaceId}
            set={move}
          />
          <Select
            label="Priority"
            options={['LOW', 'MEDIUM', 'HIGH', 'URGENT'].map((id) => ({
              name: id[0] + id.slice(1).toLowerCase(),
              id,
            }))}
            current={priority}
            set={setPriority}
          />
          <Field
            label="Planned minutes"
            keyboardType="number-pad"
            value={minutes}
            onChangeText={(v) => plan(v.replace(/\D/g, ''))}
          />
          <PickerField
            mode="date"
            label="Deadline"
            value={date}
            onChange={setDate}
          />
          {!valid && <Body>Enter a valid date or clear the deadline.</Body>}
        </>
      )}
      {changed && (
        <Body>
          The task changed elsewhere. Reopen it to see the latest version.
        </Body>
      )}
      <Action
        title="Save changes"
        disabled={pending || !title.trim() || !valid || changed}
        onPress={save}
      />
      <Action
        title={task ? 'Delete task' : 'Delete workspace'}
        disabled={pending || changed}
        onPress={remove}
      />
    </Card>
  )
}

export default function Details() {
  const { taskId, workspaceId, edit } = useLocalSearchParams<{
    edit?: string
    taskId?: string
    workspaceId?: string
  }>()
  const { data, error, pending, offline, mutate, reload } = useResource(
    'board',
    api!.board,
  )
  const c = usePalette()
  const [editing, setEditing] = useState(edit === '1')
  const task = data?.tasks.find((row) => row.id === taskId)
  const space = data?.workspaces.find(
    (w) => w.id === (taskId ? task?.workspaceId : workspaceId),
  )
  return (
    <Screen
      title={
        taskId ? (editing ? 'Edit task' : 'Task details') : 'Workspace settings'
      }
      back={close}
    >
      {space && task && !editing && (
        <>
          <View style={{ gap: 6, paddingVertical: 8 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: 'InterMedium',
                fontSize: 24,
                letterSpacing: -0.8,
                color: c.ink,
              }}
            >
              {task.title}
            </Text>
            <Body>
              {space.name} · {task.status.replace('_', ' ').toLowerCase()}
            </Body>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: 'Inter',
                  fontSize: 40,
                  letterSpacing: -1.6,
                  color: c.ink,
                }}
              >
                {Math.floor((task.spentSeconds ?? 0) / 60)}m
              </Text>
              <Body>Tracked</Body>
            </View>
            <Card>
              <Body>Planned</Body>
              <Heading>{Math.floor(task.plannedDurationSeconds / 60)}m</Heading>
            </Card>
          </View>
          <Card>
            <Progress
              label="Planned time"
              value={
                (100 * task.spentSeconds) /
                Math.max(1, task.plannedDurationSeconds)
              }
            />
            <Body>
              {task.deadlineDate
                ? 'Deadline · ' + new Date(task.deadlineDate).toLocaleString()
                : 'No deadline'}
            </Body>
          </Card>
          {!!task.description && (
            <>
              <Heading>Description</Heading>
              <Body>{task.description}</Body>
            </>
          )}
          <Card>
            <Body>Priority · {task.priority}</Body>
            <Body>
              Start date ·{' '}
              {task.startDate
                ? new Date(task.startDate).toLocaleString()
                : 'Unscheduled'}
            </Body>
          </Card>
        </>
      )}

      {error ? (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Refresh" onPress={reload} />
        </>
      ) : null}
      {!data && !error && <Feedback kind="loading" message="Loading…" />}
      {data &&
        (space && (!taskId || task) ? (
          task?.status === 'COMPLETED' ? (
            <Body>Completed tasks are locked.</Body>
          ) : task && !editing ? (
            <Action title="Edit task" onPress={() => setEditing(true)} />
          ) : (
            <Editor
              key={taskId || workspaceId}
              spaces={data.workspaces}
              sessionId={data.activeSession?.id ?? ''}
              task={task}
              workspace={space}
              mutate={mutate}
              pending={pending || offline}
            />
          )
        ) : (
          <Body>This item is no longer available.</Body>
        ))}
    </Screen>
  )
}
