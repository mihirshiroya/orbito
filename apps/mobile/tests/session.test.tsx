jest.mock('@shopify/react-native-skia', () => {
  if (require('react-native').Platform.OS === 'android')
    throw new Error('Skia unavailable at startup')
  return {
    Canvas: 'Canvas',
    Group: 'Group',
    Path: 'Path',
    Circle: 'Circle',
    Oval: 'Oval',
  }
})
import { render, screen, fireEvent } from '@testing-library/react-native'
import { Text, Pressable } from 'react-native'
import { SessionProvider, useSession, api } from '../src/session'
import { ApiError } from '../src/api'
import * as SecureStore from 'expo-secure-store'

jest.mock('lucide-react-native', () => ({
  AlertCircle: 'AlertCircle',
  ArrowRight: 'ArrowRight',
  ArrowLeft: 'ArrowLeft',
  Inbox: 'Inbox',
}))
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}))

const user = {
  id: 'one',
  email: 'local@example.com',
  firstName: 'Local',
  lastName: 'Tester',
}
const tokens = { refreshToken: 'rotated', accessToken: 'valid' }
function Probe() {
  const { account, logout } = useSession()
  if (!account) return <Text>Logged out</Text>
  return (
    <Pressable onPress={logout}>
      <Text>
        {account.preferences.onboardingComplete ? 'Workspace' : 'Setup'}
      </Text>
    </Pressable>
  )
}
function mount() {
  render(
    <SessionProvider>
      <Probe />
    </SessionProvider>,
  )
}
beforeEach(() => {
  jest.clearAllMocks()
  let stored: string | null = 'previous'
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => stored)
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (_, value) => {
    stored = value
  })
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
    stored = null
  })
  jest.spyOn(api!, 'profile').mockResolvedValue(user)
  jest.spyOn(api!, 'preferences').mockResolvedValue({
    fields: {},
    habitStreaks: {},
    onboardingComplete: true,
  })
  jest.spyOn(api!, 'refresh').mockResolvedValue(tokens)
  jest.spyOn(api!, 'logout').mockResolvedValue({})
})
afterEach(() => {
  jest.restoreAllMocks()
})

test('returning user restores, rotates and revokes the current refresh token', async () => {
  mount()
  fireEvent.press(await screen.findByText('Workspace'))
  await screen.findByText('Logged out')
  expect(api!.refresh).toHaveBeenCalledWith('previous')
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String),
    'rotated',
    expect.any(Object),
  )
  expect(SecureStore.deleteItemAsync).toHaveBeenCalled()
  expect(api!.logout).toHaveBeenCalledWith('rotated')
})
test('expired refresh credentials are cleared, while a network outage can retry', async () => {
  jest
    .mocked(api!.refresh)
    .mockRejectedValueOnce(new TypeError('offline'))
    .mockRejectedValueOnce(new ApiError(404, 'expired'))
  mount()
  const retry = await screen.findByText('Retry')
  expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled()
  fireEvent.press(retry)
  await screen.findByText('Logged out')
  expect(SecureStore.deleteItemAsync).toHaveBeenCalled()
})
test('concurrent expired access requests share a single refresh operation', async () => {
  jest.mocked(api!.profile).mockRejectedValueOnce(new ApiError(401, 'expired'))
  jest
    .mocked(api!.preferences)
    .mockRejectedValueOnce(new ApiError(401, 'expired'))
  mount()
  await screen.findByText('Workspace')
  expect(api!.refresh).toHaveBeenCalledTimes(2)
  expect(api!.preferences).toHaveBeenCalledTimes(2)
  expect(api!.profile).toHaveBeenCalledTimes(2)
})

test('first setup launches a dismissible native tour', async () => {
  function Complete() {
    const { save } = useSession()
    return (
      <Pressable onPress={() => save({}, true)}>
        <Text>Finish</Text>
      </Pressable>
    )
  }
  jest
    .mocked(api!.preferences)
    .mockResolvedValueOnce({
      fields: {},
      habitStreaks: {},
      onboardingComplete: false,
    })
    .mockResolvedValueOnce({
      fields: {},
      habitStreaks: {},
      onboardingComplete: true,
      firstCompletion: true,
    })
  render(
    <SessionProvider>
      <Complete />
    </SessionProvider>,
  )
  fireEvent.press(await screen.findByText('Finish'))
  fireEvent.press(await screen.findByText('Next'))
  expect(screen.getByText('Start your day')).toBeTruthy()
  fireEvent.press(screen.getByText('Skip tour'))
  expect(screen.queryByText('Skip tour')).toBeNull()
})
