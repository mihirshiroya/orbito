const mockSignIn = jest.fn()
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: () => mockSignIn(),
  },
  isSuccessResponse: (result: { type: string }) => result.type === 'success',
}))
test('native Google cancellation and verified identity payload', async () => {
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID =
    '456-test.apps.googleusercontent.com'
  process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID =
    '123-test.apps.googleusercontent.com'
  const { chooseGoogle } = require('../src/google')
  mockSignIn.mockResolvedValueOnce({ type: 'cancelled' })
  expect(await chooseGoogle()).toBeUndefined()
  mockSignIn.mockResolvedValueOnce({ type: 'success', data: { user: {} } })
  await expect(chooseGoogle()).rejects.toThrow('ID token')
  mockSignIn.mockResolvedValueOnce({
    type: 'success',
    data: {
      idToken: 'test.google.identity',
      user: { id: '123', email: 'test@example.org' },
    },
  })
  expect(await chooseGoogle()).toMatchObject({
    googleToken: 'test.google.identity',
    googleId: '123',
    email: 'test@example.org',
  })
})
