import {
  act,
  fireEvent,
  render,
  screen,
  renderHook,
} from '@testing-library/react-native'
import { Text } from 'react-native'
import { SessionCache } from '../src/cache'
import { useResource } from '../src/resource'
import { Monitor } from '../src/monitor'
import { transition } from '../src/optimistic'
import type { Board, Task } from '../src/api'

const mockCache = new SessionCache()
const mockRun = (fn: (token: string) => unknown) => fn('token')
let mockSignal: (raw: string) => void
const mockConfirm = jest.fn()
const mockPause = jest.fn()
jest.mock('../src/session', () => ({
  useSession: () => ({
    cache: mockCache,
    run: mockRun,
    account: { preferences: { fields: { reminderMinutes: 5 } } },
  }),
  api: {
    board: async () => mockCache.read<Board>('board')?.value,
    confirmActive: (...args: unknown[]) => mockConfirm(...args),
    taskAction: (...args: unknown[]) => mockPause(...args),
  },
}))
jest.mock('../src/live', () => ({
  useTimerStream: (fn: typeof mockSignal) => {
    mockSignal = fn
  },
}))
jest.mock('expo-router', () => ({
  useFocusEffect: (fn: () => void) => require('react').useEffect(fn, [fn]),
}))
jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
const task = {
  id: 'a',
  title: 'Read',
  spentSeconds: 0,
  status: 'TODO',
  updatedAt: 1,
} as Task
const board: Board = {
  tasks: [task],
  dayActive: true,
  activeSession: null,
  workspaces: [],
}
beforeEach(() => {
  mockCache.clear()
  mockPause.mockReset()
  jest.useFakeTimers()
})
afterEach(() => jest.useRealTimers())
test('both screens see an optimistic start before the write resolves and keep it on a stale refetch', async () => {
  const fetcher = jest.fn(async () => board)
  const { result } = renderHook(() => [
    useResource('board', fetcher),
    useResource('board', fetcher),
  ])
  await act(async () => {})
  let finish!: (task: Task) => void
  const request = new Promise<Task>((resolve) => {
    finish = resolve
  })
  let saved!: Promise<boolean>
  act(() => {
    saved = result.current[0].mutate(() => request, transition('a', 'start'))
  })
  expect(result.current[1].pending).toBe(true)
  expect(result.current[1].data?.activeSession?.taskId).toBe('a')
  await act(async () => {
    finish({ ...task, status: 'IN_PROGRESS', updatedAt: 2 })
    expect(await saved).toBe(true)
  })
  expect(result.current[0].pending).toBe(false)
  expect(result.current[1].data?.tasks[0].status).toBe('IN_PROGRESS')
})
test('check-in confirmation survives duplicate frames, and pause dismisses immediately', async () => {
  const start = Date.now() - 301000
  const active = {
    ...board,
    activeSession: { taskId: 'a', startedAt: start, committedSeconds: 0 },
    tasks: [{ ...task, status: 'IN_PROGRESS' }],
  }
  mockCache.commit('board', mockCache.begin('board'), active)
  const frame = () =>
    mockSignal(
      JSON.stringify({
        status: 'running',
        taskId: 'a',
        taskTitle: 'Read',
        serverTime: Date.now(),
        sessionStartedAt: start,
      }),
    )
  render(
    <Monitor>
      <Text>Tabs</Text>
    </Monitor>,
  )
  act(frame)
  act(() => jest.advanceTimersByTime(1))
  fireEvent.press(screen.getByText('Keep working'))
  act(() => jest.advanceTimersByTime(15000))
  act(frame)
  expect(screen.queryByText('Keep working')).toBeNull()
  act(() => jest.advanceTimersByTime(285001))
  let finish!: (t: Task) => void
  mockPause.mockReturnValue(
    new Promise<Task>((resolve) => {
      finish = resolve
    }),
  )
  fireEvent.press(screen.getByText('Pause task'))
  expect(mockCache.read<Board>('board')?.value.activeSession).toBeNull()
  expect(screen.queryByText('Keep working')).toBeNull()
  await act(async () => {
    finish({ ...task, status: 'ON_HOLD', updatedAt: 3 })
  })
  act(frame)
  act(() => jest.advanceTimersByTime(310000))
  expect(screen.queryByText('Keep working')).toBeNull()
  expect(mockPause).toHaveBeenCalledTimes(1)
})

function startCheckIn(elapsed = 300000) {
  const start = Date.now() - elapsed
  const active = {
    ...board,
    activeSession: {
      id: 'session',
      taskId: 'a',
      startedAt: start,
      committedSeconds: 0,
    },
    tasks: [{ ...task, status: 'IN_PROGRESS' }],
  }
  mockCache.commit('board', mockCache.begin('board'), active)
  render(
    <Monitor>
      <Text>Tabs</Text>
    </Monitor>,
  )
  const frame = (status = 'running', committedSeconds = 0) =>
    mockSignal(
      JSON.stringify({
        status,
        sessionId: 'session',
        committedSeconds,
        taskId: 'a',
        taskTitle: 'Read',
        serverTime: Date.now(),
        sessionStartedAt: start,
      }),
    )
  act(() => frame())
  act(() => jest.advanceTimersByTime(0))
  return frame
}
test('unanswered check-in holds exactly once after 30 seconds despite repeated timer frames', async () => {
  mockPause.mockResolvedValue({ ...task, status: 'ON_HOLD', updatedAt: 2 })
  const frame = startCheckIn()
  expect(screen.getByText('Auto-pause in 30s')).toBeTruthy()
  act(() => jest.advanceTimersByTime(15000))
  act(() => frame())
  act(() => jest.advanceTimersByTime(14999))
  expect(mockPause).not.toHaveBeenCalled()
  expect(screen.getByText('Auto-pause in 1s')).toBeTruthy()
  await act(async () => {
    jest.advanceTimersByTime(1)
  })
  expect(mockPause).toHaveBeenCalledWith('token', 'a', 'hold', {
    expectedSessionId: 'session',
    expectedCommittedSeconds: 0,
  })
  expect(mockCache.read<Board>('board')?.value.tasks[0].status).toBe('ON_HOLD')
  expect(mockCache.read<Board>('board')?.value.activeSession).toBeNull()
  expect(screen.queryByText('Keep working')).toBeNull()
  await act(async () => frame())
  act(() => jest.advanceTimersByTime(60000))
  expect(mockPause).toHaveBeenCalledTimes(1)
})
test('a stopped session cancels its auto-hold deadline', () => {
  const frame = startCheckIn()
  act(() => jest.advanceTimersByTime(20000))
  act(() => frame('paused'))
  act(() => jest.advanceTimersByTime(10000))
  expect(mockPause).not.toHaveBeenCalled()
})
test('reconnecting after the deadline immediately holds an overdue task', async () => {
  mockPause.mockResolvedValue({ ...task, status: 'ON_HOLD', updatedAt: 2 })
  startCheckIn(340000)
  await act(async () => {})
  expect(mockPause).toHaveBeenCalledTimes(1)
})
test('failed auto-hold rolls back and leaves manual retry available without a loop', async () => {
  mockPause.mockRejectedValueOnce(new Error('offline'))
  startCheckIn()
  await act(async () => {
    jest.advanceTimersByTime(30000)
  })
  act(() => jest.advanceTimersByTime(10000))
  expect(mockCache.read<Board>('board')?.value.activeSession?.taskId).toBe('a')
  expect(screen.getByText(/Could not pause/)).toBeTruthy()
  expect(mockPause).toHaveBeenCalledTimes(1)
  mockPause.mockResolvedValue({ ...task, status: 'ON_HOLD', updatedAt: 2 })
  await act(async () => {
    fireEvent.press(screen.getByText('Pause task'))
  })
  expect(mockCache.read<Board>('board')?.value.activeSession).toBeNull()
})

test('a remote confirmation cancels an imminent timeout', () => {
  const frame = startCheckIn()
  act(() => jest.advanceTimersByTime(29000))
  act(() => frame('running', 329))
  act(() => jest.advanceTimersByTime(2000))
  expect(mockPause).not.toHaveBeenCalled()
  expect(screen.queryByText('Keep working')).toBeNull()
})
test('keep working checkpoints the observed session on the server', async () => {
  mockConfirm.mockResolvedValue({ committedSeconds: 300 })
  startCheckIn()
  await act(async () => {
    fireEvent.press(screen.getByText('Keep working'))
  })
  expect(mockConfirm).toHaveBeenCalledWith('token', 'a', 'session')
  act(() => jest.advanceTimersByTime(31000))
  expect(mockPause).not.toHaveBeenCalled()
  expect(screen.queryByText('Keep working')).toBeNull()
})
