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
