import { Monitor } from '../../src/monitor'
import { Tabs } from 'expo-router'
import { House, Columns3, Notebook, CircleUserRound } from 'lucide-react-native'
import { useColorScheme, useWindowDimensions } from 'react-native'
import brand from '../../src/brand.json'

const routes = [
  ['overview', 'Overview', House],
  ['kanban', 'Kanban', Columns3],
  ['notes', 'Notes', Notebook],
  ['profile', 'Profile', CircleUserRound],
] as const

export default function Workspace() {
  const colors = useColorScheme() === 'dark' ? brand.dark : brand.light
  const tablet = useWindowDimensions().width >= 768
  return (
    <Monitor>
      <Tabs
        initialRouteName="overview"
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarPosition: tablet ? 'left' : 'bottom',
          tabBarHideOnKeyboard: true,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors['text-secondary'],
          tabBarStyle: {
            backgroundColor: colors.background,
            borderColor: colors.border,
          },
          tabBarLabelStyle: { fontFamily: 'InterMedium' },
        }}
      >
        {routes.map(([name, title, Icon]) => (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title,
              // Home and Kanban supply their own floating dock on phones.
              ...(!tablet && (name === 'overview' || name === 'kanban')
                ? { tabBarStyle: { display: 'none' as const } }
                : {}),
              tabBarIcon: ({ color, size }) => (
                <Icon color={color} size={size} />
              ),
            }}
          />
        ))}
      </Tabs>
    </Monitor>
  )
}
