import { chooseGoogle, googleEnabled } from '../src/google'
import { resetToken } from '../src/security'
import { useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { View, Text } from 'react-native'
import {
  Page,
  Intro,
  Input as Field,
  Button as Action,
  Notice,
  styles,
} from '../src/entry-ui'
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
    <Page>
      <Intro
        title={
          register
            ? 'Create your account'
            : mode === 'login'
              ? 'Welcome back'
              : mode === 'forgot'
                ? 'Forgot your password?'
                : 'Choose a new password'
        }
        description={
          register
            ? 'Keep your tasks, notes and focus sessions in sync.'
            : mode === 'login'
              ? 'Sign in to pick up where you left off.'
              : mode === 'forgot'
                ? 'Enter your account email to get a reset link.'
                : 'Enter a new password for your Orbito account.'
        }
      />
      <View key={mode} style={{ gap: 18 }}>
        {register && (
          <>
            <Field
              label="First name"
              autoComplete="given-name"
              value={firstName}
              onChangeText={first}
            />
            <Field
              label="Last name"
              autoComplete="family-name"
              value={lastName}
              onChangeText={last}
            />
          </>
        )}
        {mode !== 'reset' && (
          <Field
            label="Email address"
            placeholder="you@example.com"
            autoCorrect={false}
            onSubmitEditing={mode === 'forgot' ? submit : undefined}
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
            autoCorrect={false}
            placeholder={register ? 'At least 8 characters' : undefined}
            autoCapitalize="none"
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
        )}
        {mode === 'login' && (
          <Action
            disabled={busy}
            title="Forgot password?"
            onPress={() => change('forgot')}
          />
        )}
        {error || message ? <Notice message={error || message} /> : null}
        <Action kind="primary" title={title} busy={busy} onPress={submit} />
        {googleEnabled && (register || mode === 'login') && (
          <Action
            kind="outline"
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
      </View>
      <View
        style={[
          styles.wrap,
          { borderTopWidth: 1, borderColor: '#D5DDDA', paddingTop: 12 },
        ]}
      >
        {mode === 'login' && <Text style={styles.text}>New to Orbito?</Text>}
        <Action
          disabled={busy}
          title={mode === 'login' ? 'Create account' : 'Back to sign in'}
          onPress={() => change(mode === 'login' ? 'register' : 'login')}
        />
      </View>
    </Page>
  )
}
