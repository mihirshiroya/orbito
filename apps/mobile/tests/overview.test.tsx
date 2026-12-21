import { fireEvent, render, screen } from '@testing-library/react-native'
import Overview from '../app/(tabs)/overview'
import { dayKey } from '../src/calendar'
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../src/session', () => ({
  api: {},
  useSession: () => ({
    account: { user: { firstName: 'Alexandra Elizabeth Montgomery' } },
  }),
}))
jest.mock('../src/resource', () => ({
  useResource: (key: string) => ({
    data: key === 'board' ? { tasks: mockTasks } : mockDashboard,
  }),
}))
const now = new Date()
const yesterday = new Date()
yesterday.setDate(now.getDate() - 1)
const mockTasks = [
  {
    id: '1',
    title: 'Review design',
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
  ],
  daySeries: [{ label: '9a', current: 60, previous: 30 }],
  weekSeries: [{ label: 'Mon', current: 60, previous: 10 }],
  hourlyHeatmap: [{ date: dayKey(now), hour: 0, minutes: 30 }],
  heatmap: [{ date: dayKey(now), minutes: 60 }],
  activity: [],
}
test('overview compares ranges and includes unfinished and newly completed carryovers', () => {
  render(<Overview />)
  expect(screen.getByText(/Alexandra Elizabeth Montgomery/)).toBeTruthy()
  expect(screen.getByText('Daily heatmap')).toBeTruthy()
  expect(screen.getByText('1h')).toBeTruthy()
  expect(screen.getByText(/1 of 2 complete/)).toBeTruthy()
  expect(screen.getByText(/1 day overdue/)).toBeTruthy()
  expect(screen.queryByText('Old task')).toBeNull()
  expect(screen.queryByText('Future task')).toBeNull()
  expect(screen.getByText('No recent activity yet.')).toBeTruthy()
  fireEvent.press(screen.getByText('9a'))
  expect(screen.getByText(/Yesterday 30m/)).toBeTruthy()
  fireEvent.press(screen.getByText('This week'))
  expect(screen.getByText('Weekly heatmap')).toBeTruthy()
  expect(screen.getByText('4h')).toBeTruthy()
  expect(screen.queryByText('9a')).toBeNull()
})
jest.mock('lucide-react-native', () =>
  Object.fromEntries(
    [
      'CalendarDays',
      'ChartColumn',
      'Clock',
      'ListChecks',
      'Target',
      'Timer',
      'CircleCheck',
      'Circle',
      'Activity',
    ].map((name) => [name, name]),
  ),
)
