import { dayKey, monthGrid, shiftMonth, scheduled } from '../src/calendar.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
test('calendar keeps local dates across leap years and month boundaries', () => {
  const feb = shiftMonth(new Date(2024, 0, 31), 1)
  assert.equal(dayKey(feb), '2024-02-29')
  const grid = monthGrid(feb)
  assert.equal(grid.length, 42)
  assert.equal(grid[0].getDay(), 1)
  assert.equal(dayKey(shiftMonth(new Date(2025, 0, 1), -1)), '2024-12-01')
  const range = {
    startDate: new Date(2024, 1, 29, 19).getTime(),
    deadlineDate: new Date(2024, 2, 1, 8).getTime(),
  }
  assert.ok(scheduled(feb, range))
  assert.ok(!scheduled(new Date(2024, 2, 1), range))
})
