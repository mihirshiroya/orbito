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
