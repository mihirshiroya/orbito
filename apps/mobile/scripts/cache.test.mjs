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

test('multiple saved sections and Markdown survive stale folder reads and update the list immediately', () => {
  const cache = new SessionCache()
  const key = 'folder:f'
  const folder = { id: 'f', updatedAt: 1, title: 'Journal', items: 0 }
  const original = {
    folder,
    doc: { topics: [{ id: 't', title: 'Week', subtopics: [] }] },
  }
  cache.commit('folders', cache.begin('folders'), [folder])
  cache.commit(key, cache.begin(key), original)
  let reloads = 0
  cache.subscribe(key, () => reloads++)
  const read = () => cache.read(key).value
  for (let i = 1; i <= 3; i++) {
    const updated = { ...folder, items: i, updatedAt: 2 * i }
    const section = cache.write(key, (note, result) => ({
      ...note,
      doc: {
        topics: note.doc.topics.map((t) => ({
          ...t,
          subtopics: [
            ...t.subtopics,
            { id: result?.id ?? 'pending', content: [] },
          ],
        })),
      },
    }))
    assert.equal(read().doc.topics[0].subtopics.length, i)
    section.finish({ id: 's' + i, folder: updated })
    const add = cache.write(key, (note, result) => ({
      ...note,
      doc: {
        topics: note.doc.topics.map((t) => ({
          ...t,
          subtopics: t.subtopics.map((s) =>
            s.id === 's' + i
              ? {
                  ...s,
                  content: [
                    { id: result?.id ?? 'pending', content: '# Page ' + i },
                  ],
                }
              : s,
          ),
        })),
      },
    }))
    const summary = { ...updated, updatedAt: 2 * i + 1 }
    add.finish({ folder: summary, id: 'b' + i })
    cache.commit(key, cache.begin(key), original)
    cache.commit(key, cache.begin(key), { ...original, folder: summary })
    cache.commit('folders', cache.begin('folders'), [folder])
    assert.equal(cache.read('folders').value[0].items, i)
    assert.equal(
      read().doc.topics[0].subtopics[i - 1].content[0].content,
      '# Page ' + i,
    )
  }
  assert.equal(reloads, 0)
  const newer = { ...original, folder: { ...folder, updatedAt: 12 } }
  cache.commit(key, cache.begin(key), newer)
  assert.equal(read(), newer)
})
test('created folders open from their write response and deleted folders stay removed', () => {
  const cache = new SessionCache()
  cache.commit('folders', cache.begin('folders'), [])
  const folder = { id: 'f', title: 'Work', items: 0, updatedAt: 2 }
  const note = { folder, doc: { topics: [] } }
  cache
    .write('folders', (folders, result) => [
      result?.folder ?? folder,
      ...folders,
    ])
    .finish(note)
  cache.commit('folders', cache.begin('folders'), [])
  assert.deepEqual(cache.read('folder:f').value, note)
  assert.deepEqual(cache.read('folders').value, [folder])
  cache.write('folder:f', (v) => v).finish({ deletedFolder: 'f' })
  cache.commit('folders', cache.begin('folders'), [folder])
  assert.deepEqual(cache.read('folders').value, [])
  assert.equal(cache.read('folder:f'), undefined)
})
