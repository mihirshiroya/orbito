import { router } from 'expo-router'
import { useState } from 'react'
import { Action, Heading, Screen, Card, Body, Feedback } from '../../src/ui'
import { useSession } from '../../src/session'
export default function Profile() {
  const { account, logout } = useSession()
  const [error, setError] = useState(false)
  if (!account) return null
  const { user } = account
  return (
    <Screen>
      <Card>
        <Heading>
          {user.firstName} {user.lastName}
        </Heading>
        <Body>{user.email}</Body>
        <Action
          title="Preferences"
          onPress={() => router.push('/preferences')}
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
