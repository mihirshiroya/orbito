import { router } from 'expo-router'
import { Action, Heading, Screen } from '../../src/ui'

export default function Profile() {
  return <Screen><Heading>Profile</Heading>
    <Action title="Preferences" onPress={() => router.push('/preferences')} />
  </Screen>
}
