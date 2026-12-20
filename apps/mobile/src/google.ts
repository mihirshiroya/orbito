import { Platform } from 'react-native'
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
export const googleEnabled =
  !!webClientId && (Platform.OS === 'android' || !!iosClientId)
export async function chooseGoogle() {
  if (!googleEnabled)
    throw new Error('Google sign-in is unavailable in this build.')
  // Load only in configured native builds. Expo Go has no Google sign-in module.
  const { GoogleSignin, isSuccessResponse } =
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin')
  GoogleSignin.configure({ webClientId, iosClientId })
  if (Platform.OS === 'android')
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true })
  const response = await GoogleSignin.signIn()
  if (!isSuccessResponse(response)) return
  const { idToken, user } = response.data
  if (!idToken) throw new Error('Google did not return an ID token.')
  return {
    googleToken: idToken,
    googleId: user.id,
    email: user.email,
    firstName: user.givenName || user.name || '',
    lastName: user.familyName || '',
    avatar: user.photo || '',
  }
}
