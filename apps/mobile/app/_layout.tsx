import { Stack } from 'expo-router'
import { useFonts } from 'expo-font'
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular'
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium'
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold'
import { Screen, Feedback } from '../src/ui'

export default function RootLayout() {
  const [ready, error] = useFonts({
    Inter: Inter_400Regular, InterMedium: Inter_500Medium, Outfit: Outfit_600SemiBold,
  })
  if (!ready && !error) return <Screen><Feedback kind="loading" message="Loading Orbito…" /></Screen>
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: true }}>
    <Stack.Screen name="preferences" options={{ presentation: "formSheet", sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }} />
  </Stack>
}
