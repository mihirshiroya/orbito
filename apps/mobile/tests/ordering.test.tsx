import { fireEvent, render, screen } from '@testing-library/react-native'
import Kanban from '../app/(tabs)/kanban'

const mockReorder = jest.fn()
const mockExtra: object[] = []
afterEach(() => {
  mockExtra.length = 0
})
const mockTask = { workspaceId: 'w', status: 'TODO', priority: 'LOW' }
jest.mock('../src/monitor', () => ({ useBoardRefresh: jest.fn() }))
jest.mock('expo-router', () => ({ router: {} }))
jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  ...Object.fromEntries(
    'House Columns3 CalendarDays Folder LayoutGrid Search Ellipsis Play Pause Clock CircleCheck X ChevronDown'
      .split(' ')
      .map((name) => [name, name]),
  ),
  Inbox: 'Inbox',
}))
jest.mock('../src/session', () => ({
  useSession: () => ({}),
  api: { reorderTasks: (...args: unknown[]) => mockReorder(...args) },
}))
jest.mock('../src/resource', () => ({
  useResource: () => ({
    mutate: (fn: (t: string) => unknown) => fn('token'),
    pending: false,
    offline: false,
    data: {
      workspaces: [{ id: 'w', name: 'Home' }],
      tasks: [
        { ...mockTask, id: 'a', title: 'Alpha' },
        ...mockExtra,
        { ...mockTask, id: 'other', title: 'Other', workspaceId: 'other' },
        { ...mockTask, id: 'done', title: 'Done', status: 'COMPLETED' },
        { ...mockTask, id: 'b', title: 'Beta' },
      ],
    },
  }),
}))
test('moves only within the current column and disables both boundaries', () => {
  render(<Kanban />)
  fireEvent.press(screen.getByLabelText('Actions for Alpha'))
  expect(screen.getByLabelText('Move up: Alpha')).toBeDisabled()
  fireEvent.press(screen.getByLabelText('Close'))
  fireEvent.press(screen.getByLabelText('Actions for Beta'))
  expect(screen.getByLabelText('Move down: Beta')).toBeDisabled()
  fireEvent.press(screen.getByLabelText('Move up: Beta'))
  expect(mockReorder).toHaveBeenCalledWith(
    'token',
    'w',
    'TODO',
    ['b', 'a'],
    ['a', 'b'],
  )
})

test('a cancelled drag does not write and release saves once', () => {
  mockReorder.mockClear()
  render(<Kanban />)
  fireEvent.press(screen.getByLabelText('Actions for Alpha'))
  fireEvent.press(screen.getByText('Drag to reorder'))
  const handle = screen.getByLabelText('Drag Alpha')
  const drag = () => {
    fireEvent(handle, 'responderGrant', { nativeEvent: { pageY: 100 } })
    fireEvent(handle, 'responderMove', { nativeEvent: { pageY: 162 } })
  }
  drag()
  fireEvent(handle, 'responderTerminate')
  expect(mockReorder).not.toHaveBeenCalled()
  drag()
  fireEvent(handle, 'responderRelease')
  expect(mockReorder).toHaveBeenCalledTimes(1)
  expect(mockReorder).toHaveBeenCalledWith(
    'token',
    'w',
    'TODO',
    ['b', 'a'],
    ['a', 'b'],
  )
})

test('searches across workspaces and switches columns', () => {
  render(<Kanban />)
  expect(screen.getByText('Other')).toBeTruthy()
  fireEvent.changeText(screen.getByLabelText('Search tasks'), ' ALPH ')
  expect(screen.queryByText('Other')).toBeNull()
  expect(screen.getByText('Alpha')).toBeTruthy()
  fireEvent.press(screen.getByLabelText('Clear search'))
  fireEvent.press(screen.getByText('Completed'))
  expect(screen.getByText('Done')).toBeTruthy()
  expect(screen.queryByText('Alpha')).toBeNull()
})

test('day hides upcoming tasks and retains unfinished work', () => {
  mockExtra.push(
    {
      ...mockTask,
      id: 'later',
      title: 'Upcoming',
      startDate: Date.now() + 172800000,
    },
    {
      ...mockTask,
      id: 'old',
      title: 'Carryover',
      createdAt: Date.now() - 172800000,
    },
  )
  render(<Kanban />)
  expect(screen.getByText('Upcoming')).toBeTruthy()
  fireEvent.press(screen.getByText('Day'))
  expect(screen.queryByText('Upcoming')).toBeNull()
  expect(screen.getByText('Carryover')).toBeTruthy()
})

test('reordering keeps hidden tasks in their slots', () => {
  mockExtra.push({ ...mockTask, id: 'hidden', title: 'Hidden' })
  render(<Kanban />)
  fireEvent.changeText(screen.getByLabelText('Search tasks'), 'a')
  fireEvent.press(screen.getByLabelText('Actions for Alpha'))
  fireEvent.press(screen.getByLabelText('Move down: Alpha'))
  expect(mockReorder).toHaveBeenCalledWith(
    'token',
    'w',
    'TODO',
    ['b', 'hidden', 'a'],
    ['a', 'hidden', 'b'],
  )
})
