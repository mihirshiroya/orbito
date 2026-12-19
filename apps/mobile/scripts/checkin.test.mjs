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
