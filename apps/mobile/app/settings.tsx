import {
  Appearance,
  Alert,
  Pressable,
  Text,
  useColorScheme,
} from 'react-native'
import { router } from 'expo-router'
import {
  Action,
  Body,
  Card,
  Heading,
  Screen,
  Segments,
  usePalette,
  GroupRow,
} from '../src/ui'
import { back } from '../src/mobile-dock'
import { useSession } from '../src/session'
import config from '../app.json'
export default function Settings() {
  const { logout } = useSession()
  const c = usePalette()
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
      <Heading>Account</Heading>
      <Card>
        {(
          [
            ['Account profile', '/profile'],
            ['Preferences', '/preferences'],
            ['Security', '/security'],
          ] as const
        ).map(([title, path], index) => (
          <GroupRow first={index === 0} key={path}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={() => router.push(path)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 44,
              }}
            >
              <Text style={{ color: c.ink, fontFamily: 'Inter', fontSize: 15 }}>
                {title}
              </Text>
              <Text style={{ color: c.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          </GroupRow>
        ))}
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
