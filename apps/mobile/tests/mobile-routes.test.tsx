import { render, screen, fireEvent } from '@testing-library/react-native'
import { router } from 'expo-router'
import Menu from '../app/menu'
import Notes from '../app/(tabs)/notes'
import Notifications from '../app/notifications'
import Workspace from '../app/workspace'
import Timer from '../app/timer'
import Sessions from '../app/sessions'
import Calendar from '../app/calendar'
import Preferences from '../app/preferences'
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useLocalSearchParams: () => ({ id: 'w' }),
}))
jest.mock('@react-native-community/datetimepicker', () => 'Picker')
jest.mock('../src/monitor', () => ({ useBoardRefresh: jest.fn() }))
jest.mock('lucide-react-native', () =>
  Object.fromEntries(
    'Inbox AlertCircle House Columns3 CalendarDays Folder LayoutGrid Search Ellipsis Play Pause Clock CircleCheck X ChevronDown Plus ChevronRight Bell User Settings ChartColumn SlidersHorizontal Shield Timer'
      .split(' ')
      .map((n) => [n, n]),
  ),
)
const mockAction = jest.fn()
jest.mock('../src/session', () => ({
  api: { taskAction: (...args: unknown[]) => mockAction(...args) },
  useSession: () => ({
    account: {
      user: { firstName: 'Sam', lastName: 'Ray' },
      preferences: { fields: { name: 'Sam' }, habitStreaks: {} },
    },
  }),
}))
const mockBoard = {
  workspaces: [{ id: 'w', name: 'Project' }],
  tasks: [
    {
      id: 'one',
      title: 'Review',
      status: 'TODO',
      workspaceId: 'w',
      priority: 'LOW',
      plannedDurationSeconds: 3600,
      spentSeconds: 0,
      startDate: null,
    },
    {
      id: 'two',
      title: 'Another',
      status: 'TODO',
      workspaceId: 'other',
      priority: 'HIGH',
      startDate: null,
    },
    {
      id: 'three',
      title: 'Writing',
      status: 'IN_PROGRESS',
      workspaceId: 'w',
      spentSeconds: 20,
      plannedDurationSeconds: 1200,
      startDate: null,
    },
  ],
  activeSession: {
    taskId: 'three',
    startedAt: Date.now(),
    committedSeconds: 0,
  },
  dayActive: true,
}
jest.mock('../src/resource', () => ({
  useResource: (key: string) => ({
    mutate: (fn: (t: string) => void) => fn('token'),
    data:
      key === 'board'
        ? mockBoard
        : key === 'folders'
          ? [{ id: 'folder', title: 'Plans', items: 2 }]
          : key === 'dashboard'
            ? {
                activity: [
                  { id: 'a', kind: 'focus', text: 'Focused' },
                  { id: 'b', kind: 'created', text: 'Task added' },
                ],
              }
            : {
                goalSeconds: 3600,
                sessions: [
                  {
                    id: 's',
                    taskName: 'Writing',
                    durationSeconds: 1800,
                    start: '2026-05-10T10:00:00Z',
                    end: '2026-05-10T10:30:00Z',
                  },
                ],
              },
  }),
}))
test('More links to workspaces and session log', () => {
  render(<Menu />)
  fireEvent.press(screen.getByText('Manage'))
  expect(router.push).toHaveBeenCalledWith('/workspaces')
  fireEvent.press(screen.getByText('Session log'))
  expect(router.push).toHaveBeenCalledWith('/sessions')
})
test('workspace board stays scoped', () => {
  render(<Workspace />)
  expect(screen.getByText('Review')).toBeTruthy()
  expect(screen.queryByText('Another')).toBeNull()
  fireEvent.press(screen.getByText('In progress'))
  expect(screen.getByText('Writing')).toBeTruthy()
})
test('timer pauses the active task', () => {
  render(<Timer />)
  fireEvent.press(screen.getByText('Pause'))
  expect(mockAction).toHaveBeenCalledWith(
    'token',
    'three',
    'hold',
    expect.any(Object),
  )
})
test('session log calculates progress from recorded time', () => {
  render(<Sessions />)
  expect(screen.getByLabelText('30 minutes')).toHaveStyle({
    left: '0%',
    width: '100%',
  })
  expect(screen.getByText('50%')).toBeTruthy()
  expect(screen.getByText('00:30:00')).toBeTruthy()
})
test('filter activity by category', () => {
  render(<Notifications />)
  fireEvent.press(screen.getByText('Sessions'))
  expect(screen.getByText('Focused')).toBeTruthy()
  expect(screen.queryByText('Task added')).toBeNull()
})
test('folder search can be cleared', () => {
  render(<Notes />)
  fireEvent.changeText(screen.getByLabelText('Search folders'), 'xyz')
  expect(screen.getByText('No matching notes.')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Clear search'))
  fireEvent.press(screen.getByText('Plans'))
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/folder',
    params: { id: 'folder' },
  })
})
test('calendar exposes day, week and month layouts', () => {
  render(<Calendar />)
  fireEvent.press(screen.getByText('Week'))
  expect(screen.getAllByText('M')).toHaveLength(1)
  fireEvent.press(screen.getByText('Day'))
  expect(screen.queryByText('M')).toBeNull()
  fireEvent.press(screen.getByText('Month'))
  expect(screen.getByLabelText(new Date().toDateString())).toBeTruthy()
})
test('preference summaries open the matching section', () => {
  render(<Preferences />)
  expect(screen.getByText('Sam')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Edit Personal identity'))
  expect(screen.getByLabelText('Preferred name').props.value).toBe('Sam')
  fireEvent.press(screen.getByText('Cancel'))
  expect(screen.getByText('Preferences')).toBeTruthy()
})
