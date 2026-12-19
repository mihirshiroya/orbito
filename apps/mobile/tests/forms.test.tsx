jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
import {
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react-native'
import { Editor } from '../src/editor'
import Login from '../app/login'

const mockSave = jest.fn()
const mockLogin = jest.fn()
const mockSession = {
  account: { preferences: { fields: {}, habitStreaks: {} } },
  save: mockSave,
  login: mockLogin,
}
jest.mock('../src/session', () => ({ useSession: () => mockSession }))
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({}),
  router: { canGoBack: () => false, replace: jest.fn() },
}))

function button(name: string) {
  fireEvent.press(screen.getByRole('button', { name }))
}
function type(label: string, value: string) {
  fireEvent.changeText(screen.getByLabelText(label), value)
}
beforeEach(() => jest.clearAllMocks())

test('email login trims email and masks password', async () => {
  render(<Login />)
  type('Email address', ' person@example.com ')
  type('Password', 'sample password')
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true)
  button('Sign in')
  await waitFor(() =>
    expect(mockLogin).toHaveBeenCalledWith(
      { email: 'person@example.com', password: 'sample password' },
      false,
    ),
  )
})

test('six sections keep dated goals, ranges, reminders and skill details', async () => {
  render(<Editor setup />)
  fireEvent.press(screen.getByText('Designer'))
  fireEvent.press(screen.getByText(/Photography/))
  button('Continue')
  button('Add to Career goals')
  type('Career goals 1', 'Write a book')
  type('Target date', '2027-02-20')
  button('Mark complete')
  button('Continue')
  fireEvent.changeText(screen.getAllByLabelText('Start')[0], '09:00')
  fireEvent.changeText(screen.getAllByLabelText('End')[0], '17:00')
  button('Continue')
  fireEvent.press(screen.getByText('10'))
  button('Continue')
  button('Add to Skills to acquire')
  type('Skills to acquire 1', 'Drawing')
  type('Progress (%)', '55')
  type('Resources, one per line', 'Book')
  fireEvent.press(screen.getByRole('radio', { name: 'Current courses' }))
  button('Continue')
  fireEvent.press(screen.getByText('Friendly'))
  button('Finish setup')
  await waitFor(() =>
    expect(mockSave).toHaveBeenCalledWith(
      expect.objectContaining({
        occupation: 'Designer',
        interests: [{ name: 'Photography' }],
        weekdayWork: '09:00–17:00',
        career: [{ name: 'Write a book', date: '2027-02-20', completed: true }],
        reminderMinutes: '10',
        courses: [{ name: 'Drawing', progress: 55, resources: ['Book'] }],
        personality: 'Friendly',
      }),
      true,
      mockSession.account.preferences,
      false,
    ),
  )
}, 30000)

test('cancel does not save local preference edits', () => {
  render(<Editor />)
  fireEvent.press(screen.getByText('Designer'))
  button('Cancel')
  expect(mockSave).not.toHaveBeenCalled()
})

test('skip completes onboarding without triggering the tour', async () => {
  render(<Editor setup />)
  button('Skip setup')
  await waitFor(() =>
    expect(mockSave).toHaveBeenCalledWith(
      {},
      true,
      mockSession.account.preferences,
      true,
    ),
  )
})
