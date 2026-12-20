import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import Security from '../app/security'
import Reports from '../app/reports'
import { dayKey } from '../src/calendar'

const mockChange = jest.fn()
const mockLogout = jest.fn()
jest.mock('expo-router', () => ({ router: {} }))
jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  Inbox: 'Inbox',
}))
jest.mock('../src/session', () => ({
  api: { changePassword: (...args: unknown[]) => mockChange(...args) },
  useSession: () => ({
    logout: mockLogout,
    run: (fn: (token: string) => unknown) => fn('token'),
  }),
}))
jest.mock('../src/resource', () => ({
  useResource: (key: string) => ({
    data:
      key === 'devices'
        ? []
        : {
            monthly: {
              totalCompleted: 3,
              avgTasksPerDay: 1,
              days: [
                { date: key.slice(7) + '-01', completed: 3, focusMinutes: 24 },
              ],
            },
            focusMonth: {
              totalMinutes: 24,
              prevTotalMinutes: 20,
              avgMinutesPerDay: 2,
            },
            focus30: { totalMinutes: 24, prevTotalMinutes: 20 },
            projects: [],
            achievements: [],
            totalFocusHours: 1,
            stats: {
              totalCompleted: 3,
              currentStreak: 1,
              longestStreak: 1,
              longestSessionSeconds: 1440,
            },
          },
  }),
}))
test('switching report months uses the selected period and exposes daily totals', () => {
  render(<Reports />)
  fireEvent.press(screen.getByText('Previous month'))
  const now = new Date()
  const date = dayKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  fireEvent.press(screen.getByLabelText(date + ', 24 minutes, 3 completed'))
  expect(screen.getByText(date + ' · 24 min · 3 completed')).toBeTruthy()
})
test('password mismatch blocks submission and successful change clears local session', async () => {
  render(<Security />)
  fireEvent.changeText(screen.getByLabelText('Current password'), 'before')
  fireEvent.changeText(
    screen.getByLabelText('New password'),
    'another password',
  )
  const submit = screen.getByText('Change password and sign out')
  expect(submit).toBeDisabled()
  fireEvent.changeText(
    screen.getByLabelText('Confirm new password'),
    'another password',
  )
  fireEvent.press(submit)
  await waitFor(() => expect(mockLogout).toHaveBeenCalledTimes(1))
  expect(mockChange).toHaveBeenCalledWith('token', 'before', 'another password')
})
