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
  await api.startDay(t)
  const task = await api.newTask(t, ws.id, 'Read', 0)
  const stream = await fetch(api.timerUrl, {
    headers: { Authorization: 'Bearer ' + t },
    signal: AbortSignal.timeout(8000),
  })
  assert.ok(stream.ok)
  const reader = stream.body.getReader()
  let states = 0
  const receive = timerFrames(() => states++)
  async function nextState() {
    const before = states
    while (before === states) {
      const result = await reader.read()
      assert.ok(!result.done)
      receive(result.value)
    }
  }
  await nextState()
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
