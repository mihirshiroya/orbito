import { timerFrames } from '../src/events.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'
const api = createApi(
  'http://127.0.0.1:' + Number(process.env.TEST_API_PORT || 5000),
  true,
)
test('workspace, focus session and end-day habit check', async () => {
  const { accessToken: t, refreshToken } = await api.login(
    {
      firstName: 'Local',
      lastName: 'Mobile',
      email: randomUUID() + '@example.com',
      password: randomUUID() + 'Za1!',
    },
    true,
  )
  await api.preferences(t, { build: [{ name: 'Reading' }] }, true)
  await api.newWorkspace(t, 'Personal')
  const ws = (await api.board(t)).workspaces[0]
  assert.equal(ws.name, 'Personal')
  const second = (await api.newWorkspace(t, 'Other')).data.workspace
  await api.workspaceDetails(t, second.id, {
    name: 'Reading',
    description: 'Books',
  })
  const disposable = await api.newTask(t, ws.id, 'Temporary', 5)
  const sibling = await api.newTask(t, ws.id, 'Sibling', 5)
  const order = [sibling.id, disposable.id]
  const prior = [disposable.id, sibling.id]
  await api.reorderTasks(t, ws.id, 'TODO', order, prior)
  await assert.rejects(api.reorderTasks(t, ws.id, 'TODO', prior, prior), {
    status: 409,
  })
  assert.deepEqual(
    (await api.board(t)).tasks.map((item) => item.id),
    order,
  )
  await api.removeTask(t, sibling.id)
  const changed = await api.editTask(t, disposable.id, {
    title: 'Another',
    priority: 'HIGH',
    workspaceId: second.id,
    plannedDurationSeconds: 600,
    description: 'Content',
  })
  await assert.rejects(
    api.editTask(t, disposable.id, {
      title: 'Stale',
      expectedUpdatedAt: disposable.updatedAt,
    }),
    { status: 409 },
  )
  assert.equal((await api.board(t)).tasks[0].title, 'Another')
  assert.equal(changed.priority, 'HIGH')
  assert.equal(changed.workspaceId, second.id)
  assert.equal(changed.plannedDurationSeconds, 600)
  await api.removeTask(t, disposable.id)
  await api.removeWorkspace(t, second.id)
  assert.equal((await api.board(t)).tasks.length, 0)
  const task = await api.newTask(t, ws.id, 'Read', 0)
  const stream = await fetch(api.timerUrl, {
    headers: { Authorization: 'Bearer ' + t },
    signal: AbortSignal.timeout(8000),
  })
  assert.ok(stream.ok)
  const reader = stream.body.getReader()
  let states = 0
  let frame
  const receive = timerFrames((raw) => {
    states++
    frame = JSON.parse(raw)
  })
  async function nextState() {
    const before = states
    while (before === states) {
      const result = await reader.read()
      assert.ok(!result.done)
      receive(result.value)
    }
  }
  await nextState()
  assert.equal(frame.dayActive, false)
  await api.startDay(t, frame.dayVersion)
  await nextState()
  assert.equal(frame.dayActive, true)
  assert.equal(frame.dayVersion, 1)
  const start = Date.now()
  await api.schedule(t, task.id, start)
  await nextState()
  await reader.cancel()
  assert.equal((await api.board(t)).tasks[0].startDate, start)
  assert.equal(
    (await api.taskAction(t, task.id, 'start')).status,
    'IN_PROGRESS',
  )
  assert.equal((await api.board(t)).activeSession.taskId, task.id)
  const history = await api.sessions(t, '', new Date().getTimezoneOffset())
  assert.ok(history.sessions.some((s) => s.running))
  await api.taskAction(t, task.id, 'hold')
  assert.equal(
    (await api.taskAction(t, task.id, 'complete')).status,
    'COMPLETED',
  )
  const review = await api.endDay(t)
  assert.ok(review.completed.includes('Read'))
  await api.habits(t, review.day, [review.habits[0].id])
  assert.equal((await api.preferences(t)).habitStreaks.build[0], 1)
  await api.logout(refreshToken)
})

test('racing devices cannot replace a running or restarted timer', async () => {
  const { accessToken: t, refreshToken } = await api.login(
    {
      firstName: 'Timer',
      lastName: 'Race',
      email: randomUUID() + '@example.com',
      password: randomUUID() + 'Za1!',
    },
    true,
  )
  const ws = (await api.newWorkspace(t, 'Timers')).data.workspace
  await api.startDay(t)
  await api.newTask(t, ws.id, 'One', 5)
  await api.newTask(t, ws.id, 'Two', 5)
  const { tasks } = await api.board(t)
  const results = await Promise.allSettled(
    tasks.map((task) =>
      api.taskAction(t, task.id, 'start', {
        expectedSessionId: '',
        expectedTimerTaskVersion: task.updatedAt,
      }),
    ),
  )
  assert.equal(
    results.filter((r) => r.status === 'fulfilled').length,
    1,
    JSON.stringify(results),
  )
  assert.equal(results.find((r) => r.status === 'rejected').reason.status, 409)
  const { activeSession: first } = await api.board(t)
  assert.ok(first.id)
  const old = { expectedSessionId: first.id }
  await api.taskAction(t, first.taskId, 'hold', old)
  await api.taskAction(t, first.taskId, 'start', { expectedSessionId: '' })
  const { activeSession: second } = await api.board(t)
  assert.notEqual(first.id, second.id)
  await assert.rejects(api.removeTask(t, first.taskId, first.id), {
    status: 409,
  })
  await assert.rejects(api.removeWorkspace(t, ws.id, first.id), { status: 409 })
  await assert.rejects(api.endDay(t, first.id), { status: 409 })
  await assert.rejects(api.taskAction(t, first.taskId, 'hold', old), {
    status: 409,
  })
  await assert.rejects(api.confirmActive(t, first.taskId, first.id), {
    status: 409,
  })
  await assert.rejects(api.heartbeat(t, first.id), { status: 409 })
  assert.equal((await api.heartbeat(t, second.id)).ok, true)
  assert.equal(
    (await api.board(t)).activeSession.committedSeconds,
    second.committedSeconds,
  )
  await api.confirmActive(t, second.taskId, second.id)
  await assert.rejects(
    api.taskAction(t, first.taskId, 'hold', {
      expectedSessionId: second.id,
      expectedCommittedSeconds: 999,
    }),
    { status: 409 },
  )
  assert.equal((await api.board(t)).activeSession.id, second.id)
  await api.endDay(t, second.id)
  await api.logout(refreshToken)
})

test('a delayed day change cannot cross an end and restart', async () => {
  const { accessToken: t, refreshToken } = await api.login(
    {
      firstName: 'Shared',
      lastName: 'Day',
      email: randomUUID() + '@example.com',
      password: randomUUID() + 'Za1!',
    },
    true,
  )
  const initial = await api.board(t)
  assert.equal(initial.dayActive, false)
  assert.equal(initial.dayVersion, 0)
  const attempts = await Promise.allSettled([
    api.startDay(t, 0),
    api.startDay(t, 0),
  ])
  assert.equal(attempts.filter((a) => a.status === 'fulfilled').length, 1)
  assert.equal(attempts.find((a) => a.status === 'rejected').reason.status, 409)
  const started = await api.board(t)
  assert.equal(started.dayVersion, 1)
  assert.equal(started.dayActive, true)
  const closed = await api.endDay(t, '', started.dayVersion)
  assert.equal(closed.dayVersion, 2)
  await assert.rejects(api.startDay(t, initial.dayVersion), { status: 409 })
  await api.startDay(t, closed.dayVersion)
  await assert.rejects(api.endDay(t, '', started.dayVersion), { status: 409 })
  const reopened = await api.board(t)
  assert.equal(reopened.dayActive, true)
  assert.equal(reopened.dayVersion, 3)
  const ws = (await api.newWorkspace(t, 'Shared')).data.workspace
  const task = await api.newTask(t, ws.id, 'Focus', 5)
  await assert.rejects(
    api.taskAction(t, task.id, 'start', { expectedDayVersion: 1 }),
    { status: 409 },
  )
  await api.taskAction(t, task.id, 'start', { expectedDayVersion: 3 })
  const session = (await api.board(t)).activeSession
  await assert.rejects(api.endDay(t, '', 3), { status: 409 })
  await api.endDay(t, session.id, 3)
  const ended = await api.board(t)
  assert.equal(ended.dayActive, false)
  assert.equal(ended.activeSession, null)
  assert.equal(ended.tasks[0].status, 'ON_HOLD')
  await api.logout(refreshToken)
})
