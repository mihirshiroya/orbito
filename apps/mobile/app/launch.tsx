import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Logo, Photo, styles } from '../src/entry-ui'

export default function Launch() {
  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <StatusBar style="light" />
      <Photo full />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'flex-end',
            padding: 24,
            paddingBottom: 40,
          }}
        >
          <Logo size={60} />
          <Text
            style={{
              color: 'white',
              fontFamily: 'EntryDisplay',
              fontSize: 44,
              marginTop: 20,
            }}
          >
            Orbito
          </Text>
          <Text
            style={{
              color: '#f0f0f0',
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
          <Pressable
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: '#8ab6bc' }]}
            onPress={() =>
              router.push({ pathname: '/login', params: { mode: 'register' } })
            }
          >
            <Text
              style={{
                color: '#0d0d0d',
                fontFamily: 'EntryDisplay',
                fontSize: 16,
              }}
            >
              Create your account
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[
              styles.pill,
              { backgroundColor: '#ffffff26', marginTop: 8 },
            ]}
            onPress={() => router.push('/login')}
          >
            <Text
              style={{
                color: 'white',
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
