import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Logo, useEntryColors, styles } from '../src/entry-ui'

export default function Launch() {
  const c = useEntryColors()
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'flex-end',
            padding: 24,
            paddingBottom: 40,
          }}
        >
          <View
            style={{ flex: 1, justifyContent: 'center', paddingVertical: 48 }}
          >
            <Logo size={56} color={c.accent} />
            <Text
              style={{
                color: c.ink,
                fontFamily: 'EntryDisplay',
                fontSize: 44,
                marginTop: 20,
              }}
            >
              Orbito
            </Text>
            <Text
              style={{
                color: c.muted,
                fontFamily: 'Inter',
                fontSize: 17,
                lineHeight: 27,
                maxWidth: 275,
                marginTop: 12,
                marginBottom: 32,
              }}
            >
              Your tasks, notes and calendar in one place.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: c.ink }]}
            onPress={() =>
              router.push({ pathname: '/login', params: { mode: 'register' } })
            }
          >
            <Text
              style={{
                color: c.bg,
                fontFamily: 'EntryDisplay',
                fontSize: 16,
              }}
            >
              Create your account
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: c.card, marginTop: 8 }]}
            onPress={() => router.push('/login')}
          >
            <Text
              style={{
                color: c.ink,
                fontFamily: 'EntryDisplay',
                fontSize: 16,
              }}
            >
              Sign in
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  )
}
