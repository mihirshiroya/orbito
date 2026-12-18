// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import reducer, {
  checkIntervalChanged,
  tasksReplaced,
  timerUpdated,
  timerTick,
  RESPONSE_WINDOW_MS,
} from './taskSlice'

afterEach(() => vi.useRealTimers())

it.each([5, 10, 15, 30])('checks in after %i minutes of a running task', (minutes) => {
  vi.useFakeTimers()
  const start = Date.now()
  const due = start + minutes * 60_000
  let state = reducer(
    undefined,
    tasksReplaced([
      {
        id: 'task',
        title: 'Practice',
        workspaceId: 'workspace',
        status: 'IN_PROGRESS',
        priority: 'MEDIUM',
        description: '',
        position: 0,
        startDate: null,
        deadlineDate: null,
        plannedDurationSeconds: 0,
        actualDurationSeconds: 0,
        startedAt: start,
        createdAt: start,
        completedAt: null,
      },
    ]),
  )
  state = reducer(state, timerUpdated({ phase: 'running', taskId: 'task', lastCheckTime: start }))
  state = reducer(state, checkIntervalChanged(minutes))
  vi.setSystemTime(due - 1)
  state = reducer(state, timerTick())
  expect(state.timer.isStale).toBe(false)
  vi.setSystemTime(due)
  state = reducer(state, timerTick())
  expect(state.timer.isStale).toBe(true)
  expect(state.timer.checkDeadline).toBe(due + RESPONSE_WINDOW_MS)
})
