import Svg, { Path } from 'react-native-svg'
import { chooseGoogle, googleEnabled } from '../src/google'
import { resetToken } from '../src/security'
import { useState } from 'react'
import { useLocalSearchParams } from 'expo-router'
import { ActivityIndicator, View, Text } from 'react-native'
import {
  Page,
  AuthHeader,
  useEntryColors,
  Input as Field,
  Button as Action,
  Notice,
  styles,
} from '../src/entry-ui'
import { api, useSession } from '../src/session'

export default function Login() {
  const params = useLocalSearchParams()
  const token = resetToken(params.token)
  const c = useEntryColors()
  const [confirmation, confirm] = useState('')
  const [googleBusy, setGoogleBusy] = useState(false)
  const [mode, setMode] = useState(
    token
      ? 'reset'
      : params.token !== undefined
        ? 'invalid'
        : params.mode === 'register'
          ? 'register'
          : 'login',
  )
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
    confirm('')
    setError('')
    setMessage('')
  }
  async function submit() {
    if (busy) return
    if ((register || mode === 'reset') && password !== confirmation) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'forgot') {
        await api!.recover(email.trim())
        change('sent')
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

  const recovering = mode === 'forgot' || mode === 'sent'
  const resetting = mode === 'reset' || mode === 'invalid'
  const headline = register
    ? 'Get more done,\nevery day'
    : recovering
      ? "Locked out?\nWe'll get you back in"
      : resetting
        ? 'Set a new password\nand keep going'
        : 'Pick up right\nwhere you left off'
  const heading = register
    ? 'Create your account'
    : recovering
      ? 'Forgot your password?'
      : resetting
        ? 'Reset your password'
        : 'Sign in to your account'
  const signIn = () => change('login')
  const muted = [styles.text, { color: c.muted }]
  const startGoogle = async () => {
    setBusy(true)
    setGoogleBusy(true)
    setError('')
    try {
      const identity = await chooseGoogle()
      if (identity) await googleLogin(identity)
    } catch {
      setError('Google sign-in failed. Check your connection or use email.')
    } finally {
      setBusy(false)
      setGoogleBusy(false)
    }
  }
  if (googleBusy)
    return (
      <Page photo header={<AuthHeader headline="One moment" />}>
        <Text style={[styles.heading, { color: c.ink, fontSize: 24 }]}>
          Continue with Google
        </Text>
        <ActivityIndicator size="large" color={c.accent} />
        <Text style={muted}>Signing in…</Text>
      </Page>
    )
  return (
    <Page
      key={mode}
      photo
      header={
        <AuthHeader
          headline={headline}
          back={recovering || resetting ? signIn : undefined}
        />
      }
    >
      <Text
        accessibilityRole="header"
        style={[styles.heading, { fontSize: 24, lineHeight: 32, color: c.ink }]}
      >
        {heading}
      </Text>
      {mode === 'sent' ? (
        <>
          <Notice
            success
            message="If an account uses that email, a reset link is on its way."
          />
          <Action title="Try another email" onPress={() => change('forgot')} />
        </>
      ) : mode === 'invalid' ? (
        <>
          <Notice message="Invalid reset link. Request a new link to reset your password." />
          <Action
            kind="primary"
            title="Request a new link"
            onPress={() => change('forgot')}
          />
        </>
      ) : (
        <View style={{ gap: 16 }}>
          {mode === 'forgot' && (
            <Text style={muted}>
              Enter the email you signed up with. We send a secure reset link.
            </Text>
          )}
          {!!(error || message) && (
            <Notice success={!error} message={error || message} />
          )}
          {register && (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field
                  label="First name"
                  placeholder="First name"
                  autoComplete="given-name"
                  value={firstName}
                  onChangeText={first}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Last name"
                  placeholder="Last name"
                  autoComplete="family-name"
                  value={lastName}
                  onChangeText={last}
                />
              </View>
            </View>
          )}
          {!resetting && (
            <Field
              label="Email address"
              placeholder="Enter your email"
              autoCorrect={false}
              onSubmitEditing={recovering ? submit : undefined}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
          )}
          {!recovering && (
            <Field
              label={resetting ? 'New password' : 'Password'}
              secureTextEntry
              autoCorrect={false}
              placeholder={
                resetting ? 'Enter a new password' : 'Enter your password'
              }
              autoCapitalize="none"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={mode === 'login' ? submit : undefined}
            />
          )}
          {(register || resetting) && (
            <>
              <Text style={[...muted, { fontSize: 13, marginTop: -10 }]}>
                {register
                  ? 'At least 8 characters'
                  : 'Must contain uppercase, lowercase, number and special character'}
              </Text>
              <Field
                label={register ? 'Confirm password' : 'Confirm new password'}
                placeholder="Confirm your password"
                secureTextEntry
                autoCorrect={false}
                autoCapitalize="none"
                autoComplete="new-password"
                value={confirmation}
                onChangeText={confirm}
                onSubmitEditing={submit}
              />
            </>
          )}
          {mode === 'login' && (
            <View style={{ alignItems: 'flex-end', marginTop: -10 }}>
              <Action
                disabled={busy}
                title="Forgot password?"
                caption="Forgot your password?"
                onPress={() => change('forgot')}
              />
            </View>
          )}
          <Action kind="primary" title={title} busy={busy} onPress={submit} />
          {googleEnabled && (register || mode === 'login') && (
            <>
              <View style={styles.row}>
                <View
                  style={{ height: 1, flex: 1, backgroundColor: c.raise }}
                />
                <Text style={muted}>OR</Text>
                <View
                  style={{ height: 1, flex: 1, backgroundColor: c.raise }}
                />
              </View>
              <Action
                kind="outline"
                icon={
                  <Svg width={20} height={20} viewBox="0 0 24 24">
                    <Path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <Path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <Path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <Path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </Svg>
                }
                title={register ? 'Sign up with Google' : 'Sign in with Google'}
                disabled={busy}
                onPress={startGoogle}
              />
            </>
          )}
        </View>
      )}
      <View style={[styles.wrap, { justifyContent: 'center' }]}>
        {(register || mode === 'login') && (
          <Text style={muted}>
            {register ? 'Already have an account?' : "Don't have an account?"}
          </Text>
        )}
        <Action
          disabled={busy}
          title={mode === 'login' ? 'Create account' : 'Back to sign in'}
          caption={
            mode === 'login' ? 'Sign up' : register ? 'Sign in' : undefined
          }
          onPress={() => change(mode === 'login' ? 'register' : 'login')}
        />
      </View>
    </Page>
  )
}
