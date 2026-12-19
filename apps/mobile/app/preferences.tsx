import { router } from 'expo-router'
import { Screen, Heading, Action, Body } from '../src/ui'

export default function Preferences() {
  return <Screen><Heading>Preferences</Heading>
    <Body>Sign in to access your preferences.</Body>
    <Action title="Close" onPress={() => router.canGoBack() ? router.back() : router.replace('/profile')} />
  </Screen>
}
