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
