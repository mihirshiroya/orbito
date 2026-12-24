import { Image, View, Text, Pressable } from 'react-native'
import { Heatmaps } from '../../src/heatmaps'
import { dayKey } from '../../src/calendar'
import { useResource } from '../../src/resource'
import { MetricGrid, usePalette } from '../../src/ui'
import { router } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  Action,
  Field,
  Heading,
  Screen,
  Card,
  Body,
  Feedback,
} from '../../src/ui'
import { api, useSession } from '../../src/session'
export default function Profile() {
  const { account, logout, run, load } = useSession()
  const [error, setError] = useState(false)
  const [editing, edit] = useState(false)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  async function submit() {
    setBusy(true)
    setProblem('')
    try {
      await run((token) => api!.updateName(token, first.trim(), last.trim()))
      await load()
      edit(false)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not save profile')
    } finally {
      setBusy(false)
    }
  }
  const month = dayKey(new Date()).slice(0, 7)
  const get = useCallback((token: string) => api!.report(token, month), [month])
  const {
    data,
    error: reportError,
    reload,
  } = useResource('report:' + month, get)
  const c = usePalette()
  if (!account) return null
  const { user } = account
  return (
    <Screen
      back={() =>
        router.canGoBack() ? router.back() : router.replace('/overview')
      }
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More"
          style={{
            width: 44,
            height: 44,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 24,
            backgroundColor: c.raise,
          }}
          onPress={() => router.push('/menu')}
        >
          <Text style={{ color: c.ink, fontSize: 18 }}>•••</Text>
        </Pressable>
      }
      banner={
        <Image
          source={require('../../assets/profile.jpg')}
          resizeMode="cover"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 162,
          }}
        />
      }
      hero={
        <View
          style={{
            alignItems: 'center',
            paddingTop: 42,
            marginBottom: -40,
            zIndex: 1,
          }}
        >
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#e0d4ff',
              borderWidth: 6,
              borderColor: c.sheet,
            }}
          >
            <Text
              style={{
                fontFamily: 'EntryDisplay',
                fontSize: 30,
                color: '#281d39',
              }}
            >
              {(
                (user.firstName[0] ?? '') + (user.lastName[0] ?? '')
              ).toUpperCase()}
            </Text>
          </View>
        </View>
      }
    >
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Heading>
          {user.firstName} {user.lastName}
        </Heading>
        {typeof account.preferences.fields.occupation === 'string' && (
          <Body>{account.preferences.fields.occupation}</Body>
        )}
        <Body>{user.email}</Body>
      </View>
      {editing ? (
        <>
          <Field label="First name" value={first} onChangeText={setFirst} />
          <Field label="Last name" value={last} onChangeText={setLast} />
          {problem ? <Feedback kind="error" message={problem} /> : null}
          <Action
            title="Save name"
            busy={busy}
            disabled={!first.trim() || !last.trim()}
            onPress={submit}
          />
          <Action title="Cancel" disabled={busy} onPress={() => edit(false)} />
        </>
      ) : (
        <Action
          title="Edit profile"
          onPress={() => {
            setFirst(user.firstName)
            setLast(user.lastName)
            edit(true)
          }}
        />
      )}
      {reportError && <Action title="Retry activity" onPress={reload} />}
      {data && (
        <>
          <MetricGrid
            items={[
              ['Tasks completed', String(data.stats.totalCompleted)],
              ['Focus time', data.totalFocusHours + 'h'],
              [
                'Longest session',
                Math.floor(data.stats.longestSessionSeconds / 60) + 'm',
              ],
              ['Completion streak', data.stats.currentStreak + ' days'],
            ]}
          />
          <Heatmaps days={data.heatmap ?? []} />
          <Action
            title="View reports"
            onPress={() => router.push('/reports')}
          />
        </>
      )}
      <Card>
        <Action
          title="Preferences"
          onPress={() => router.push('/preferences')}
        />
        <Action
          title="Password and sessions"
          onPress={() => router.push('/security')}
        />
        {error && (
          <Feedback
            kind="error"
            message="Could not clear session. Please retry."
          />
        )}
        <Action
          title="Sign out"
          onPress={() => logout().catch(() => setError(true))}
        />
      </Card>
    </Screen>
  )
}
