import { chooseGoogle, googleEnabled } from '../src/google'
import { resetToken } from '../src/security'
import { useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import {
  Action,
  Body,
  Card,
  Field,
  Feedback,
  Heading,
  Screen,
  Wordmark,
} from '../src/ui'
import { api, useSession } from '../src/session'

export default function Login() {
  const token = resetToken(useLocalSearchParams().token)
  const [mode, setMode] = useState(token ? 'reset' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, first] = useState('')
  const [lastName, last] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login, googleLogin } = useSession()
  const register = mode === 'register'
  const title = register
    ? 'Create account'
    : mode === 'reset'
      ? 'Reset password'
      : mode === 'forgot'
        ? 'Send reset link'
        : 'Sign in'
  function change(next: string) {
    setMode(next)
    setPassword('')
    setError('')
    setMessage('')
  }
  async function submit() {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'forgot') {
        await api!.recover(email.trim())
        change('login')
        setMessage('Check your email for a password reset link.')
      } else if (mode === 'reset' && token) {
        await api!.reset(token, password)
        change('login')
        setMessage('Password updated. Sign in again.')
      } else
        await login(
          {
            email: email.trim(),
            password,
            ...(register
              ? { firstName: firstName.trim(), lastName: lastName.trim() }
              : {}),
          },
          register,
        )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen light>
      <Wordmark />
      <Card>
        <Heading>{title}</Heading>
        {register && (
          <>
            <Field label="First name" value={firstName} onChangeText={first} />
            <Field label="Last name" value={lastName} onChangeText={last} />
          </>
        )}
        {mode !== 'reset' && (
          <Field
            label="Email address"
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
        )}
        {mode !== 'forgot' && (
          <Field
            label="Password"
            secureTextEntry
            autoCapitalize="none"
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
        )}
        {message ? <Body>{message}</Body> : null}
        {error ? <Feedback kind="error" message={error} /> : null}
        <Action title={title} busy={busy} onPress={submit} />
        {googleEnabled && (register || mode === 'login') && (
          <Action
            title="Continue with Google"
            disabled={busy}
            onPress={async () => {
              setBusy(true)
              setError('')
              try {
                const identity = await chooseGoogle()
                if (identity) await googleLogin(identity)
              } catch {
                setError(
                  'Google sign-in failed. Check your connection or use email.',
                )
              } finally {
                setBusy(false)
              }
            }}
          />
        )}
        <Action
          disabled={busy}
          title={mode === 'login' ? 'Create account' : 'Back to sign in'}
          onPress={() => change(mode === 'login' ? 'register' : 'login')}
        />
        {mode === 'login' && (
          <Action
            disabled={busy}
            title="Forgot password?"
            onPress={() => change('forgot')}
          />
        )}
      </Card>
    </Screen>
  )
}
