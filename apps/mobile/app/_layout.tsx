import { Monitor } from '../src/monitor'
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium'
import { SessionProvider, useSession } from '../src/session'
import { Stack } from 'expo-router'
import { useFonts } from 'expo-font'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold'
import { Screen, Feedback } from '../src/ui'

export default function RootLayout() {
  const [ready, error] = useFonts({
    Inter: Inter_400Regular,
    InterMedium: Inter_500Medium,
    Outfit: Outfit_600SemiBold,
    EntryDisplay: Outfit_500Medium,
  })
  if (!ready && !error)
    return (
      <Screen>
        <Feedback kind="loading" message="Loading Orbito…" />
      </Screen>
    )
  return (
    <SessionProvider>
      <Routes />
    </SessionProvider>
  )
}
function Routes() {
  const { account } = useSession()
  const routes = (
    <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
      <Stack.Protected guard={!account}>
        <Stack.Screen name="launch" />
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected
        guard={!!account && !account.preferences.onboardingComplete}
      >
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={!!account?.preferences.onboardingComplete}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="timer" />
        <Stack.Screen name="sessions" />
        <Stack.Screen name="menu" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="workspaces" />
        <Stack.Screen name="workspace" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="reports" />
        <Stack.Screen name="security" />
        <Stack.Screen name="folder" />
        <Stack.Screen name="details" options={{ presentation: 'modal' }} />
        <Stack.Screen name="preferences" />
      </Stack.Protected>
    </Stack>
  )
  return account?.preferences.onboardingComplete ? (
    <Monitor key={account.user.id}>{routes}</Monitor>
  ) : (
    routes
  )
}
