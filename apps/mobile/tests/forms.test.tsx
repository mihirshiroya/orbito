jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker')
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: 'Canvas',
  Group: 'Group',
  Path: 'Path',
  Circle: 'Circle',
  Oval: 'Oval',
}))
jest.mock('lucide-react-native', () => ({
  CalendarDays: 'CalendarDays',
  Clock3: 'Clock3',
  X: 'X',
  AlertCircle: 'AlertCircle',
  ArrowRight: 'ArrowRight',
  ArrowLeft: 'ArrowLeft',
  Check: 'Check',
  Plus: 'Plus',
  Trash2: 'Trash2',
  Eye: 'Eye',
  EyeOff: 'EyeOff',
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
import Launch from '../app/launch'
import { router } from 'expo-router'

const mockSave = jest.fn()
const mockLogin = jest.fn()
const mockSession = {
  account: { preferences: { fields: {}, habitStreaks: {} } },
  save: mockSave,
  login: mockLogin,
}
const mockReset = jest.fn()
const mockRecover = jest.fn()
let mockParams: Record<string, string> = {}
jest.mock('../src/session', () => ({
  useSession: () => mockSession,
  api: {
    reset: (...args: unknown[]) => mockReset(...args),
    recover: (...args: unknown[]) => mockRecover(...args),
  },
}))
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: { push: jest.fn(), canGoBack: () => false, replace: jest.fn() },
}))

function button(name: string) {
  fireEvent.press(screen.getByRole('button', { name }))
}
function pick(label: string, date: Date) {
  button(label)
  fireEvent(
    screen.UNSAFE_getByType(require('@react-native-community/datetimepicker')),
    'change',
    { type: 'set' },
    date,
  )
  if (screen.queryByLabelText('Done ' + label)) button('Done ' + label)
}
function type(label: string, value: string) {
  fireEvent.changeText(screen.getByLabelText(label), value)
}
beforeEach(() => {
  mockParams = {}
  jest.clearAllMocks()
})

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
  button('Occupation')
  fireEvent.press(screen.getByText('Designer'))
  button('Done')
  button('Areas of interest')
  fireEvent.press(screen.getByText(/Photography/))
  button('Done')
  button('Continue')
  button('Add to Career goals')
  type('Career goals 1', 'Write a book')
  pick('Target date', new Date(2027, 1, 20, 12))
  button('Mark complete')
  button('Continue')
  pick('Weekday work hours Start', new Date(2027, 1, 20, 9))
  pick('Weekday work hours End', new Date(2027, 1, 20, 17))
  button('Continue')
  fireEvent.press(screen.getByText('10 min'))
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
    ),
  )
})

test('password visibility resets when switching forms', () => {
  render(<Login />)
  type('Password', 'sample password')
  button('Show password')
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false)
  button('Create account')
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true)
  expect(screen.getByLabelText('Password').props.value).toBe('')
  button('Back to sign in')
  button('Forgot password?')
  expect(screen.queryByLabelText('Password')).toBeNull()
  expect(screen.getByRole('button', { name: 'Send reset link' })).toBeTruthy()
})

test('setup keeps long names and multiple selections across steps', () => {
  render(<Editor setup />)
  const name = 'Alexandra Catherine Montgomery-Richardson'
  type('Preferred name', name)
  button('Occupation')
  fireEvent.press(
    screen.getByRole('radio', { name: 'Healthcare professional' }),
  )
  button('Done')
  button('Areas of interest')
  fireEvent.press(screen.getByRole('checkbox', { name: 'Art' }))
  fireEvent.press(screen.getByRole('checkbox', { name: 'Music' }))
  button('Done')
  button('Continue')
  button('Back')
  expect(screen.getByLabelText('Preferred name').props.value).toBe(name)
  button('Areas of interest')
  for (const interest of ['Music', 'Art'])
    expect(
      screen.getByRole('checkbox', { name: interest, checked: true }),
    ).toBeTruthy()
  button('Done')
  button('Occupation')
  expect(
    screen.getByRole('radio', {
      name: 'Healthcare professional',
      checked: true,
    }),
  ).toBeTruthy()
})

test('registration checks confirmation and submits only the existing account fields', async () => {
  mockParams = { mode: 'register' }
  render(<Login />)
  type('First name', 'Sam')
  type('Last name', 'Li')
  type('Email address', 'sam@example.com')
  type('Password', 'TestPass1!')
  button('Create account')
  expect(screen.getByText('Passwords do not match.')).toBeTruthy()
  expect(mockLogin).not.toHaveBeenCalled()
  type('Confirm password', 'TestPass1!')
  button('Create account')
  await waitFor(() =>
    expect(mockLogin).toHaveBeenCalledWith(
      {
        firstName: 'Sam',
        lastName: 'Li',
        email: 'sam@example.com',
        password: 'TestPass1!',
      },
      true,
    ),
  )
})

test('recovery offers a return to the login form', async () => {
  render(<Login />)
  button('Forgot password?')
  type('Email address', 'sam@example.com')
  button('Send reset link')
  await screen.findByText(/reset link is on its way/)
  expect(mockRecover).toHaveBeenCalledWith('sam@example.com')
  button('Back to sign in')
  expect(screen.getByText('Sign in to your account')).toBeTruthy()
})

test('reset link confirms a new password before returning to login', async () => {
  mockParams = { token: 'a'.repeat(64) }
  render(<Login />)
  type('New password', 'TestPass1!')
  type('Confirm new password', 'TestPass1!')
  button('Reset password')
  await screen.findByText('Password updated. Sign in again.')
  expect(mockReset).toHaveBeenCalledWith(mockParams.token, 'TestPass1!')
})

test('launch offers account creation and sign in', () => {
  render(<Launch />)
  button('Create your account')
  expect(router.push).toHaveBeenCalledWith({
    pathname: '/login',
    params: { mode: 'register' },
  })
  button('Sign in')
  expect(router.push).toHaveBeenCalledWith('/login')
})

test('invalid reset link offers recovery without submitting a token', () => {
  mockParams = { token: 'invalid' }
  render(<Login />)
  button('Request a new link')
  expect(screen.getByText('Forgot your password?')).toBeTruthy()
  expect(mockReset).not.toHaveBeenCalled()
})
