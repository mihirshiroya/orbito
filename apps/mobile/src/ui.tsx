import { createContext, useContext, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  type TextInputProps,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { AlertCircle, Inbox } from 'lucide-react-native'
import Svg, { Path } from 'react-native-svg'
import tokens from './brand.json'

const { space, radius, shadow } = tokens
const Theme = createContext(tokens.light)
export const useTheme = () => useContext(Theme)

export function Screen({
  children,
  light = false,
  scroll = true,
  gutter = space.page,
}: {
  children: ReactNode
  light?: boolean
  scroll?: boolean
  gutter?: number
}) {
  const dark = useColorScheme() === 'dark' && !light
  const colors = dark ? tokens.dark : tokens.light
  return (
    <Theme.Provider value={colors}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.page,
                { paddingHorizontal: gutter },
              ]}
            >
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Theme.Provider>
  )
}

export function Wordmark() {
  const colors = useTheme()
  return (
    <View style={styles.center}>
      <Svg
        width={68}
        height={68}
        viewBox={tokens.viewBox}
        fill={colors.primary}
      >
        {tokens.paths.map((d) => (
          <Path key={d} d={d} />
        ))}
      </Svg>
      <Text
        accessibilityRole="header"
        style={{
          fontFamily: 'Outfit',
          fontSize: 32,
          color: colors['text-primary'],
        }}
      >
        Orbito
      </Text>
    </View>
  )
}

export function Card({ children }: { children: ReactNode }) {
  const colors = useTheme()
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      {children}
    </View>
  )
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useTheme()
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: space.small }}>
      <Text
        style={{ fontFamily: 'InterMedium', color: colors['text-primary'] }}
      >
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors['text-secondary']}
        {...props}
        onFocus={(e) => {
          setFocused(true)
          props.onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          props.onBlur?.(e)
        }}
        style={[
          styles.field,
          {
            backgroundColor: colors['surface-soft'],
            color: colors['text-primary'],
            borderColor: focused ? colors.primary : colors.border,
          },
          props.style,
        ]}
      />
    </View>
  )
}

export function Action({
  title,
  onPress,
  busy = false,
  disabled = false,
}: {
  title: string
  onPress: () => void
  busy?: boolean
  disabled?: boolean
}) {
  const colors = useTheme()
  const ink = colors === tokens.dark ? colors.background : '#FFFFFF'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: colors.primary,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text style={{ fontFamily: 'InterMedium', color: ink }}>{title}</Text>
      )}
    </Pressable>
  )
}

export function Feedback({
  kind,
  message,
}: {
  kind: 'empty' | 'error' | 'loading'
  message: string
}) {
  const colors = useTheme()
  const Icon = kind === 'error' ? AlertCircle : Inbox
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      {kind === 'loading' ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Icon color={colors.primary} />
      )}
      <Text
        accessibilityRole={kind === 'error' ? 'alert' : 'text'}
        style={{
          fontFamily: 'Inter',
          color: colors['text-secondary'],
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: space.page,
    gap: space.large,
  },
  center: { alignItems: 'center', gap: space.medium },
  card: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    padding: space.large,
    gap: space.large,
    borderWidth: 1,
    borderRadius: radius.card,
    elevation: 1,
    shadowColor: shadow.color,
    shadowRadius: shadow.blur,
    shadowOpacity: 1,
    shadowOffset: { width: shadow.x, height: shadow.y },
  },
  field: {
    fontFamily: 'Inter',
    padding: space.medium,
    minHeight: 48,
    borderRadius: radius.control,
    borderWidth: 1,
  },
  action: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
})

export function Heading({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: 'Outfit',
        fontSize: 28,
        color: theme['text-primary'],
      }}
    >
      {children}
    </Text>
  )
}

export function Body({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <Text
      style={{
        fontFamily: 'Inter',
        lineHeight: 22,
        color: theme['text-secondary'],
      }}
    >
      {children}
    </Text>
  )
}
