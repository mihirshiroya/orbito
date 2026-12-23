jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker')
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { Alert } from 'react-native'
import Details from '../app/details'
const mockEdit = jest.fn()
const mockRemove = jest.fn()
const mockBack = jest.fn()
const mockTask = {
  id: 'task',
  workspaceId: 'space',
  title: 'Read',
  status: 'TODO',
  priority: 'LOW',
  plannedDurationSeconds: 600,
  updatedAt: 1,
}
jest.mock('../src/resource', () => ({
  useResource: () => ({
    data: {
      tasks: [mockTask],
      workspaces: [
        { id: 'space', name: 'Personal' },
        { id: 'another', name: 'Study' },
      ],
    },
    mutate: async (operation: (token: string) => Promise<void>) => {
      await operation('session')
      return true
    },
  }),
}))
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ taskId: 'task' }),
  router: { back: () => mockBack(), canGoBack: () => true },
}))
jest.mock('../src/session', () => ({
  api: {
    editTask: (...args: unknown[]) => mockEdit(...args),
    removeTask: () => mockRemove(),
  },
}))
jest.mock('lucide-react-native', () => ({
  CalendarDays: 'CalendarDays',
  Clock3: 'Clock3',
  X: 'X',
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
beforeEach(() => jest.clearAllMocks())
afterEach(() => {
  jest.restoreAllMocks()
})
test('edit moves a task and changes priority without altering untouched dates', async () => {
  render(<Details />)
  fireEvent.press(screen.getByText('Edit task'))
  fireEvent.press(screen.getByText('Study'))
  fireEvent.press(screen.getByText('High'))
  fireEvent.changeText(screen.getByLabelText('Title'), 'Read chapter')
  fireEvent.press(screen.getByText('Save changes'))
  await waitFor(() => expect(mockBack).toHaveBeenCalled())
  expect(mockEdit).toHaveBeenCalledWith('session', 'task', {
    expectedUpdatedAt: 1,
    title: 'Read chapter',
    description: '',
    priority: 'HIGH',
    workspaceId: 'another',
  })
})
test('a delete tap alone cannot remove a task', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  render(<Details />)
  fireEvent.press(screen.getByText('Edit task'))
  fireEvent.press(screen.getByText('Delete task'))
  expect(alert).toHaveBeenCalled()
  expect(mockRemove).not.toHaveBeenCalled()
})
