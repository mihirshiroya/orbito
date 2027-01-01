// @vitest-environment jsdom
import { expect, it } from 'vitest'
import notes, { fetchDoc } from './notesSlice'
import tasks, { fetchTasks } from './taskSlice'

it('discards a late board response after sign out', () => {
  const pending = tasks(undefined, fetchTasks.pending('late', undefined))
  const cleared = tasks(pending, { type: 'auth/clearAuth' })
  const late = fetchTasks.fulfilled({
    tasks: [], workspaces: [], activeSession: null, activeAccumulatedSeconds: 0, dayActive: true,
  }, 'late', undefined)
  expect(tasks(cleared, late)).toEqual(cleared)
})

it('keeps a note on transient errors and evicts it on remote deletion', () => {
  const state = notes(undefined, fetchDoc.pending('a','doc'))
  const cached = {...state, docs:{doc:{id:'doc',title:'Notes',description:'',topics:[]}}}
  const offline = notes(cached,fetchDoc.rejected(null,'a','doc','Disconnected'))
  expect(offline.docs.doc).toBeDefined()
  const retry = notes(offline,fetchDoc.pending('b','doc'))
  const deleted = notes(retry,fetchDoc.rejected(null,'b','doc','Document no longer available'))
  expect(deleted.docs.doc).toBeUndefined()
})

it('clears an expired prompt on a remote checkpoint or a restart of the same task', () => {
  const board = (id: string, committedSeconds: number) => fetchTasks.fulfilled({
    tasks: [{
      id: 'a', title: 'Read', description: null, status: 'IN_PROGRESS', priority: 'LOW',
      workspaceId: 'w', position: 0, createdAt: 1, updatedAt: 1,
    }],
    workspaces: [], dayActive: true, activeAccumulatedSeconds: 0,
    activeSession: { id, taskId: 'a', startedAt: 1000, endedAt: null, committedSeconds },
  }, 'read', undefined)
  const initial = tasks(tasks(undefined, fetchTasks.pending('read', undefined)), board('first', 0))
  const expired = { ...initial, timer: { ...initial.timer, isStale: true, checkDeadline: 331000 } }
  const reading = tasks(expired, fetchTasks.pending('read', undefined))
  expect(tasks(reading, board('first', 0)).timer.isStale).toBe(true)
  expect(tasks(reading, board('first', 310)).timer).toMatchObject({
    lastCheckTime: 311000, isStale: false, checkDeadline: null,
  })
  expect(tasks(reading, board('second', 0)).timer).toMatchObject({
    sessionId: 'second', isStale: false, checkDeadline: null,
  })
})
