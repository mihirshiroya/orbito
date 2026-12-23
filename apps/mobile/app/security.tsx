import { useRef, useState } from 'react'
import { Alert } from 'react-native'
import { router } from 'expo-router'
import { api, useSession } from '../src/session'
import { useResource } from '../src/resource'
import { Action, Body, Card, Feedback, Field, Heading, Screen } from '../src/ui'

import { chooseGoogle, googleEnabled } from '../src/google'

function GoogleAccount() {
  const { data, mutate, pending, offline, reload, error } = useResource(
    'google',
    api!.googleStatus,
  )
  const [problem, setProblem] = useState('')
  const [choosing, setChoosing] = useState(false)
  return (
    <Card>
      <Heading>Google account</Heading>
      {error && (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      )}
      {!!problem && <Feedback kind="error" message={problem} />}
      {data?.isLinked ? (
        <>
          <Body>Connected</Body>
          {data.canUnlink ? (
            <Action
              disabled={pending || offline}
              title="Disconnect Google"
              onPress={() =>
                Alert.alert(
                  'Disconnect Google?',
                  'Use your Orbito password next time.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Disconnect',
                      onPress: () => {
                        void mutate(api!.unlinkGoogle)
                      },
                    },
                  ],
                )
              }
            />
          ) : (
            <Body>Set a password before disconnecting.</Body>
          )}
        </>
      ) : (
        data && (
          <Action
            title="Connect Google"
            disabled={pending || offline || choosing}
            onPress={async () => {
              setProblem('')
              setChoosing(true)
              try {
                const identity = await chooseGoogle()
                if (identity)
                  await mutate((token) => api!.linkGoogle(token, identity))
              } catch {
                setProblem('Could not connect to Google.')
              } finally {
                setChoosing(false)
              }
            }}
          />
        )
      )}
    </Card>
  )
}
export default function Security() {
  const { run, logout, account } = useSession()
  const { data, error, reload, mutate, pending, offline } = useResource(
    'devices',
    api!.devices,
  )
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const disabled = busy || pending || offline
  async function endSessions(change: boolean) {
    if (lock.current || disabled) return
    lock.current = true
    setBusy(true)
    setProblem('')
    let saved = false
    try {
      await run((token) =>
        change
          ? api!.changePassword(token, current, next)
          : api!.logoutAll(token),
      )
      saved = true
      setCurrent('')
      setNext('')
      setConfirm('')
      await logout()
    } catch (e) {
      setProblem(
        saved
          ? 'Sessions revoked. Sign out from Profile to clear this device.'
          : e instanceof Error
            ? e.message
            : 'Could not confirm this change.',
      )
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  const active = data?.filter((session) => !session.isExpired)
  return (
    <Screen
      title="Security"
      back={() =>
        router.canGoBack() ? router.back() : router.replace('/profile')
      }
    >
      <Card>
        <Heading>Security information</Heading>
        <Body>Email</Body>
        <Body>{account?.user.email}</Body>
      </Card>
      {googleEnabled && <GoogleAccount />}
      {problem && <Feedback kind="error" message={problem} />}
      {error && (
        <>
          <Feedback kind="error" message={error} />
          <Action title="Retry" onPress={reload} />
        </>
      )}
      <Card>
        <Heading>Change password</Heading>
        <Body>
          Use at least 12 characters. Changing your password signs you out on
          all devices.
        </Body>
        <Field
          label="Current password"
          autoComplete="current-password"
          secureTextEntry
          value={current}
          onChangeText={setCurrent}
        />
        <Field
          label="New password"
          autoComplete="new-password"
          secureTextEntry
          value={next}
          onChangeText={setNext}
        />
        <Field
          label="Confirm new password"
          secureTextEntry
          value={confirm}
          onChangeText={setConfirm}
        />
        {!!confirm && next !== confirm && <Body>Passwords do not match.</Body>}
        <Action
          title="Change password and sign out"
          disabled={
            disabled ||
            !current ||
            next.length < 12 ||
            next === current ||
            next !== confirm
          }
          onPress={() => endSessions(true)}
        />
      </Card>
      <Heading>Active sessions</Heading>
      <Body>
        Revoking a session stops renewals. Existing access can continue until
        its access token expires. This device may be listed here.
      </Body>
      {!data && !error && (
        <Feedback kind="loading" message="Loading sessions…" />
      )}
      {active?.length === 0 && <Body>No active sessions</Body>}
      {active?.map((session) => (
        <Card key={session.id}>
          <Body>Issued {new Date(session.createdAt).toLocaleString()}</Body>
          <Body>Expires {new Date(session.expiresAt).toLocaleString()}</Body>
          <Action
            title="Revoke session"
            disabled={disabled}
            onPress={() =>
              Alert.alert(
                'Revoke session?',
                new Date(session.createdAt).toLocaleString(),
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Revoke',
                    style: 'destructive',
                    onPress: () => {
                      void mutate(
                        (t) => api!.revoke(t, session.id),
                        (devices) => devices.filter((d) => d.id !== session.id),
                      )
                    },
                  },
                ],
              )
            }
          />
        </Card>
      ))}
      <Action
        title="Sign out everywhere"
        disabled={disabled}
        onPress={() =>
          Alert.alert('Sign out everywhere?', 'This includes this device.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Sign out',
              style: 'destructive',
              onPress: () => {
                void endSessions(false)
              },
            },
          ])
        }
      />
    </Screen>
  )
}
