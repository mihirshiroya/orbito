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
