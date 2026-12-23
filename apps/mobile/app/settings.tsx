import { Appearance, Alert, useColorScheme } from 'react-native'
import { router } from 'expo-router'
import { Action, Body, Card, Heading, Screen, Segments } from '../src/ui'
import { back } from '../src/mobile-dock'
import { useSession } from '../src/session'
import config from '../app.json'
export default function Settings() {
  const { logout } = useSession()
  const dark = useColorScheme() === 'dark'
  return (
    <Screen title="Settings" back={back}>
      <Card>
        <Heading>Appearance</Heading>
        <Segments
          options={['Light', 'Dark']}
          value={dark ? 'Dark' : 'Light'}
          change={(v) =>
            Appearance.setColorScheme(v === 'Dark' ? 'dark' : 'light')
          }
        />
        <Action
          title="Use system appearance"
          onPress={() => Appearance.setColorScheme('unspecified')}
        />
      </Card>
      <Card>
        <Heading>Account</Heading>
        <Action
          title="Account profile"
          onPress={() => router.push('/profile')}
        />
        <Action
          title="Preferences"
          onPress={() => router.push('/preferences')}
        />
        <Action title="Security" onPress={() => router.push('/security')} />
      </Card>
      <Card>
        <Heading>About</Heading>
        <Body>Version {config.expo.version}</Body>
      </Card>
      <Action
        title="Sign out"
        onPress={() =>
          Alert.alert(
            'Log out?',
            'Your running session is kept and resumes when you sign in again.',
            [
              { text: 'Cancel' },
              {
                text: 'Log out',
                style: 'destructive',
                onPress: () =>
                  logout().catch(() => Alert.alert('Could not sign out')),
              },
            ],
          )
        }
      />
    </Screen>
  )
}
