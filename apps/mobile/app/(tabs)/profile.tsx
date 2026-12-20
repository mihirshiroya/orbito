import { router } from 'expo-router'
import { useState } from 'react'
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
  if (!account) return null
  const { user } = account
  return (
    <Screen>
      <Card>
        <Heading>
          {user.firstName} {user.lastName}
        </Heading>
        <Body>{user.email}</Body>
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
            <Action
              title="Cancel"
              disabled={busy}
              onPress={() => edit(false)}
            />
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
