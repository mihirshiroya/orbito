import { TimerLink } from '../../../packages/timer/link.ts'
import { checkAt } from '../src/checkin.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
const timer = { status: 'running', taskId: 'task', sessionStartedAt: 1000 }
test('check-ins use existing intervals and reset on confirmation', () => {
  for (const minutes of [5, 10, 15, 30]) {
    assert.equal(checkAt(timer, minutes, 0), 1000 + minutes * 60000)
    assert.equal(checkAt(timer, minutes, 80000), 80000 + minutes * 60000)
  }
  assert.equal(checkAt(timer, 0, 0), 901000)
  assert.equal(checkAt({ ...timer, status: 'paused' }, 5, 0), null)
})

test('heartbeats run once every 15 minutes and prioritize refresh after a disconnect', async () => {
  const events = []
  const link = new TimerLink(
    async () => {
      events.push('read')
      return true
    },
    async (id) => events.push(id),
    (blocked) => events.push(blocked),
  )
  await link.frame('A', 0)
  await link.frame('A', 899999)
  await link.frame('A', 900000)
  assert.deepEqual(events, ['A', 'A'])
  assert.equal(link.stalled(919999), false)
  assert.equal(link.stalled(920000), true)
  await link.frame('B', 920001)
  assert.deepEqual(events, ['A', 'A', true, 'read', 'B', false])
})
test('a second disconnect invalidates an unfinished refresh', async () => {
  const events = []
  let finish
  const link = new TimerLink(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
    async (id) => events.push(id),
    (value) => events.push(value),
  )
  link.disconnect()
  const pending = link.frame('A')
  await link.frame('A')
  link.disconnect()
  finish(true)
  await pending
  assert.deepEqual(events, [true])
  const next = link.frame('B')
  finish(true)
  await next
  assert.deepEqual(events, [true, 'B', false])
})
test('a failed renewal cannot unlock writes or continue an obsolete session', async () => {
  const events = []
  const link = new TimerLink(
    async () => true,
    async (id) => {
      events.push(id)
      throw Error()
    },
    (value) => events.push(value),
  )
  await link.frame('A')
  assert.deepEqual(events, ['A', true])
  await link.frame('')
  assert.deepEqual(events, ['A', true, false])
  link.dispose()
  await link.frame('B')
  assert.deepEqual(events, ['A', true, false])
})
