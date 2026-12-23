import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import Overview from '../app/(tabs)/overview'
import { dayKey } from '../src/calendar'
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../src/monitor', () => ({ useBoardRefresh: jest.fn() }))
jest.mock('../src/session', () => ({
  api: {},
  useSession: () => ({
    account: { user: { firstName: 'Alexandra Elizabeth Montgomery' } },
  }),
}))
jest.mock('../src/resource', () => ({
  useResource: (key: string) => ({
    data: key === 'board' ? mockBoard : mockState.data,
    error: key === 'board' ? '' : mockState.error,
    reload: mockReload,
  }),
}))
const now = new Date()
const yesterday = new Date()
yesterday.setDate(now.getDate() - 1)
const mockTasks = [
  {
    id: '1',
    title: 'Review design',
    plannedDurationSeconds: 1800,
    spentSeconds: 60,
    priority: 'HIGH',
    createdAt: +yesterday,
    status: 'TODO',
    deadlineDate: +yesterday,
  },
  {
    id: '2',
    title: 'Shipped today',
    createdAt: +yesterday,
    status: 'COMPLETED',
    completedAt: +now,
  },
  {
    id: '3',
    title: 'Old task',
    createdAt: +yesterday,
    status: 'COMPLETED',
    completedAt: +yesterday,
  },
  {
    id: '4',
    title: 'Future task',
    startDate: +now + 172800000,
    status: 'TODO',
  },
]
const mockDashboard = {
  generatedAt: +now,
  metrics: [
    {
      key: 'focus',
      label: 'Focus time',
      unit: 'minutes',
      today: 60,
      yesterday: 30,
      weekTotal: 240,
      prevWeekTotal: 120,
    },
    ...['Tasks completed', 'Completion rate', 'Focus sessions'].map(
      (label, i) => ({
        key: ['tasks', 'rate', 'sessions'][i],
        label,
        unit: i === 1 ? 'percent' : 'count',
        today: 2,
        yesterday: 3,
        weekTotal: 10,
        prevWeekTotal: 8,
      }),
    ),
  ],
  daySeries: [{ label: '9a', current: 60, previous: 30 }],
  weekSeries: [{ label: 'Mon', current: 60, previous: 10 }],
  hourlyHeatmap: [{ date: dayKey(now), hour: 0, minutes: 30 }],
  heatmap: [{ date: dayKey(now), minutes: 60 }],
  activity: [],
}
const mockBoard = {
  tasks: mockTasks,
  dayActive: true,
  activeSession: null as null | {
    startedAt: number
    committedSeconds: number
    taskId: string
  },
}
const mockReload = jest.fn()
const mockState: { data: typeof mockDashboard | undefined; error: string } = {
  data: mockDashboard,
  error: '',
}
beforeEach(() => {
  mockBoard.tasks = mockTasks
  mockBoard.activeSession = null
  mockState.data = mockDashboard
  mockState.error = ''
  jest.clearAllMocks()
})

test('overview compares ranges and includes unfinished and newly completed carryovers', () => {
  render(<Overview />)
  expect(screen.getByText(/Alexandra Elizabeth Montgomery/)).toBeTruthy()
  expect(screen.getByText('Focus by hour')).toBeTruthy()
  expect(screen.getByText('1h')).toBeTruthy()
  expect(screen.getByText(/1 of 2 complete/)).toBeTruthy()
  expect(screen.getByText(/1 day overdue/)).toBeTruthy()
  expect(screen.queryByText('Old task')).toBeNull()
  expect(screen.queryByText('Future task')).toBeNull()
  expect(screen.getByText('No recent activity yet.')).toBeTruthy()
  fireEvent.press(screen.getByText('9a'))
  expect(screen.getByText(/Yesterday 30m/)).toBeTruthy()
  fireEvent.press(screen.getByText('This week'))
  expect(screen.getByText('Weekly activity')).toBeTruthy()
  expect(screen.getByText('4h')).toBeTruthy()
  expect(screen.queryByText('9a')).toBeNull()
})

test('Home opens tasks, reports, calendar and profile through the native routes', () => {
  render(<Overview />)
  fireEvent.press(screen.getByText('Review design'))
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/details',
    params: { taskId: '1' },
  })
  fireEvent.press(screen.getByText('Focus time'))
  expect(router.push).toHaveBeenCalledWith('/reports')
  fireEvent.press(screen.getByLabelText('Calendar'))
  expect(router.push).toHaveBeenCalledWith('/calendar')
  fireEvent.press(screen.getByLabelText('More'))
  expect(router.push).toHaveBeenCalledWith('/menu')
  fireEvent.press(screen.getByLabelText('Your profile'))
  expect(router.push).toHaveBeenCalledWith('/profile')
  expect(screen.getByText('Day is active')).toBeTruthy()
})

test('Home range selection survives local theme and activity changes', () => {
  render(<Overview />)
  fireEvent.press(screen.getByText('This week'))
  fireEvent.press(screen.getByLabelText('Switch light or dark theme'))
  fireEvent.press(screen.getByLabelText('Recent activity'))
  fireEvent.press(screen.getByLabelText('Close'))
  expect(screen.getByText('Weekly activity')).toBeTruthy()
  expect(screen.getByText('4h')).toBeTruthy()
})

test('loading and retry keep board tasks available', () => {
  mockState.data = undefined
  const { rerender } = render(<Overview />)
  expect(screen.getByLabelText('Loading overview…')).toBeTruthy()
  mockState.error = 'Unable to load data.'
  rerender(<Overview />)
  fireEvent.press(screen.getByText('Retry'))
  expect(mockReload).toHaveBeenCalledTimes(1)
  expect(screen.getByText('Review design')).toBeTruthy()
})
jest.mock('lucide-react-native', () =>
  Object.fromEntries(
    [
      'House',
      'Columns3',
      'CalendarDays',
      'Folder',
      'LayoutGrid',
      'Bell',
      'Sun',
      'Moon',
      'ArrowUpRight',
      'Clock',
      'ListChecks',
      'Target',
      'TrendingDown',
      'TrendingUp',
      'CircleCheck',
      'CircleDashed',
      'X',
      'ArrowLeft',
      'ArrowRight',
      'Check',
      'Eye',
      'EyeOff',
      'Plus',
      'Trash2',
    ].map((name) => [name, name]),
  ),
)

test('active focus pill opens the running task and renders the metric grid', () => {
  mockBoard.activeSession = {
    startedAt: Date.now(),
    committedSeconds: 0,
    taskId: '1',
  }
  render(<Overview />)
  expect(screen.getByText('Completion rate')).toBeTruthy()
  expect(screen.getByText('High')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Focus timer for Review design'))
  expect(router.push).toHaveBeenCalledWith('/timer')
})
test('Home tour can be opened and dismissed from the empty board', () => {
  mockBoard.tasks = []
  render(<Overview />)
  expect(screen.getByText('No tasks for today')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Overview tour'))
  fireEvent.press(screen.getByText('Next'))
  expect(screen.getByText('Start your day')).toBeTruthy()
  fireEvent.press(screen.getByText('Back'))
  fireEvent.press(screen.getByText('Skip'))
  fireEvent.press(screen.getByText('Create a workspace'))
  expect(router.push).toHaveBeenCalledWith('/kanban')
})
