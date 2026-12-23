import test from 'node:test'
import assert from 'node:assert/strict'
import { SessionCache } from '../src/cache.ts'
test('account isolation, late replies, deletion and logout', () => {
  const a = new SessionCache(),
    b = new SessionCache()
  const old = a.begin('board')
  a.commit('board', a.begin('board'), ['new'])
  a.commit('board', old, ['old'])
  assert.deepEqual(a.read('board').value, ['new'])
  assert.ok(a.read('board').at)
  assert.equal(b.read('board'), undefined)
  const pending = a.begin('folder')
  a.drop('folder')
  a.commit('folder', pending, 'deleted')
  assert.equal(a.read('folder'), undefined)
  const late = a.begin('board')
  a.clear()
  a.commit('board', late, ['private'])
  assert.equal(a.read('board'), undefined)
})
test('bounded snapshots', () => {
  const cache = new SessionCache()
  for (let i = 0; i < 35; i++)
    cache.commit(String(i), cache.begin(String(i)), i)
  assert.equal(cache.read('0'), undefined)
  assert.equal(cache.read('34').value, 34)
})
test('a board write invalidates dependent reads and refreshes visible history', () => {
  const cache = new SessionCache()
  const refreshes = []
  const unsubscribe = cache.subscribe('sessions:today', () =>
    refreshes.push('today'),
  )
  const pending = cache.begin('report:month')
  for (const key of ['board', 'dashboard', 'sessions:today', 'folders'])
    cache.commit(key, cache.begin(key), 1)
  cache.invalidateAfterWrite('board')
  assert.equal(cache.commit('report:month', pending, 2), undefined)
  assert.equal(cache.read('dashboard'), undefined)
  assert.equal(cache.read('sessions:today'), undefined)
  assert.equal(cache.read('folders').value, 1)
  unsubscribe()
  cache.invalidateAfterWrite('board')
  assert.deepEqual(refreshes, ['today'])
  cache.invalidateAfterWrite('folder:1')
  assert.equal(cache.read('folders'), undefined)
})

import {
  boardFence,
  transition,
  newWorkspace,
  newTask,
} from '../src/optimistic.ts'
const initial = {
  dayActive: true,
  activeSession: null,
  workspaces: [],
  tasks: [{ id: 'a', updatedAt: 1, status: 'TODO', spentSeconds: 0 }],
}
test('pending task transitions are shared, block duplicate actions and roll back on failure', () => {
  const cache = new SessionCache()
  cache.commit('board', cache.begin('board'), initial)
  const late = cache.begin('board')
  const seen = []
  cache.observe('board', () =>
    seen.push(cache.read('board').value.tasks[0].status),
  )
  const tx = cache.write('board', transition('a', 'start'), boardFence)
  assert.equal(cache.read('board').value.activeSession.taskId, 'a')
  assert.equal(cache.write('board'), undefined)
  assert.equal(cache.commit('board', late, initial), undefined)
  tx.rollback()
  assert.equal(cache.read('board').value, initial)
  assert.deepEqual(seen, ['IN_PROGRESS', 'TODO'])
})
test('a lagging read cannot undo confirmed workspace, task, start and pause writes', () => {
  const cache = new SessionCache()
  const read = (value) =>
    cache.commit('board', cache.begin('board'), value).value
  read(initial)
  const write = (patch, result) =>
    cache.write('board', patch, boardFence).finish(result)
  write(newWorkspace('Work'), {
    data: { workspace: { id: 'w', name: 'Work' } },
  })
  const task = {
    ...initial.tasks[0],
    id: 'b',
    workspaceId: 'w',
    title: 'New',
    updatedAt: 2,
  }
  write(newTask('w', 'New', 0), task)
  const running = { ...task, status: 'IN_PROGRESS', updatedAt: 3 }
  write(transition('b', 'start'), running)
  const board = read(initial)
  assert.equal(board.workspaces[0].id, 'w')
  assert.equal(board.tasks[1].status, 'IN_PROGRESS')
  assert.equal(board.activeSession.taskId, 'b')
  write(transition('b', 'hold'), {
    ...running,
    status: 'ON_HOLD',
    updatedAt: 4,
  })
  assert.equal(read(board).activeSession, null)
  assert.equal(read(initial).tasks[1].status, 'ON_HOLD')
})
test('logout cannot be undone by a pending mutation', () => {
  const cache = new SessionCache()
  cache.commit('board', cache.begin('board'), initial)
  const tx = cache.write('board', transition('a', 'start'), boardFence)
  cache.clear()
  assert.equal(tx.finish({}), false)
  assert.equal(cache.read('board'), undefined)
})
