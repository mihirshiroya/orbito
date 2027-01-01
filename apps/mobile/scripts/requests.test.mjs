import test from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../src/api.ts'

test('only equivalent concurrent reads share a request', async (t) => {
  const api = createApi('https://example.test')
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ tasks: [] }),
  )
  await Promise.all([
    api.board('first'),
    api.board('first'),
    api.board('second'),
  ])
  assert.equal(network.mock.callCount(), 2)
  await Promise.all([
    api.board('first'),
    api.newWorkspace('first', 'Name'),
    api.board('first'),
  ])
  assert.equal(network.mock.callCount(), 5)
  await Promise.all([api.startDay('first'), api.startDay('first')])
  assert.equal(network.mock.callCount(), 7)
})

test('reordering persists the complete column in the selected workspace', async (t) => {
  const api = createApi('https://example.test')
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json([]),
  )
  await api.reorderTasks('token', 'space', 'TODO', ['b', 'a'])
  const [url, options] = network.mock.calls[0].arguments
  assert.equal(url, 'https://example.test/api/tasks/reorder')
  assert.equal(options.method, 'PATCH')
  assert.deepEqual(JSON.parse(options.body), {
    workspaceId: 'space',
    status: 'TODO',
    ids: ['b', 'a'],
  })
})

test('authenticated GETs request fresh responses without breaking query parameters', async (t) => {
  const api = createApi('https://example.test')
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: {} }),
  )
  await api.sessions('secret', '2026-01-01', 0)
  await api.sessions('secret', '2026-01-01', 0)
  const [url, options] = network.mock.calls[0].arguments
  assert.equal(new URL(url).searchParams.get('date'), '2026-01-01')
  assert.ok(!url.includes('secret'))
  assert.notEqual(url, network.mock.calls[1].arguments[0])
  assert.match(options.headers['Cache-Control'], /no-store/)
})

test('note creation responses keep the folder revision with each server-assigned ID', async (t) => {
  const api = createApi('https://example.test')
  const folder = { id: 'f', title: 'Work', updatedAt: 123456.75, items: 1 }
  const data = {
    folder,
    topic: { id: 'topic' },
    subtopic: { id: 'section' },
    content: { id: 'block', content: '# Draft' },
  }
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data }))
  for (const [result, id] of [
    [await api.topic('token', 'f', 'Plans'), 'topic'],
    [await api.section('token', 'topic', 'Today'), 'section'],
    [await api.addMarkdown('token', 'section', '# Draft'), 'block'],
  ]) {
    assert.equal(result.id, id)
    assert.deepEqual(result.folder, folder)
  }
})

test('paused client blocks writes, allows recovery reads and never replays', async (t) => {
  const api = createApi('https://example.test')
  const network = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ tasks: [] }),
  )
  api.pauseWrites(true)
  await assert.rejects(api.startDay('first'), { status: 0 })
  await assert.rejects(api.taskAction('first', 'a', 'hold'), { status: 0 })
  await api.freshBoard('first')
  api.pauseWrites(false)
  assert.equal(network.mock.callCount(), 1)
  assert.equal(network.mock.calls[0].arguments[1].method, 'GET')
})
