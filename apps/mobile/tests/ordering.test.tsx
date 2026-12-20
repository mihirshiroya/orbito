import { fireEvent, render, screen } from '@testing-library/react-native'
import Kanban from '../app/(tabs)/kanban'

const mockReorder = jest.fn()
const mockTask = { workspaceId: 'w', status: 'TODO', priority: 'LOW' }
jest.mock('../src/monitor', () => ({ useBoardRefresh: jest.fn() }))
jest.mock('expo-router', () => ({ router: {} }))
jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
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
        { ...mockTask, id: 'other', title: 'Other', workspaceId: 'other' },
        { ...mockTask, id: 'done', title: 'Done', status: 'COMPLETED' },
        { ...mockTask, id: 'b', title: 'Beta' },
      ],
    },
  }),
}))
test('moves only within the current column and disables both boundaries', () => {
  render(<Kanban />)
  expect(screen.getByLabelText('Move up: Alpha')).toBeDisabled()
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
