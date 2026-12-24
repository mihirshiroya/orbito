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

import { homeColors, mobileTheme, s } from './home-style'
const { space } = tokens
const Theme = createContext<typeof mobileTheme.light | null>(null)
export function useTheme() {
  const parent = useContext(Theme)
  const dark = useColorScheme() === 'dark'
  return parent ?? (dark ? mobileTheme.dark : mobileTheme.light)
}

export function usePalette() {
  return homeColors(useColorScheme() === 'dark')
}

export function Screen({
  children,
  light = false,
  scroll = true,
  gutter = 18,
  title,
  subtitle,
  back,
  right,
  footer,
  hero,
  banner,
}: {
  children: ReactNode
  light?: boolean
  scroll?: boolean
  gutter?: number
  title?: string
  subtitle?: string
  back?: () => void
  right?: ReactNode
  footer?: ReactNode
  hero?: ReactNode
  banner?: ReactNode
}) {
  const dark = useColorScheme() === 'dark' && !light
  const colors = dark ? mobileTheme.dark : mobileTheme.light
  const c = homeColors(dark)
  const header = title || back || hero
  const content = (
    <View
      style={[
        s.sheet,
        {
          paddingHorizontal: gutter,
          paddingTop: hero ? 48 : 6,
          flex: 1,
          backgroundColor: c.sheet,
        },
      ]}
    >
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            gap: 12,
            paddingBottom: footer ? 128 : 36,
          }}
        >
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </View>
  )
  return (
    <Theme.Provider value={colors}>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{ flex: 1, backgroundColor: header ? c.bg : c.sheet }}
      >
        <StatusBar style={dark ? 'light' : 'dark'} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {banner}
          {!!header && (
            <View
              style={[
                s.between,
                {
                  paddingHorizontal: 18,
                  paddingTop: 16,
                  paddingBottom: back ? 16 : 20,
                },
              ]}
            >
              {back && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  onPress={back}
                  style={[s.circle, { backgroundColor: c.raise }]}
                >
                  <Svg width={22} height={22} viewBox="0 0 24 24">
                    <Path
                      d="M20 12H4m7-7-7 7 7 7"
                      fill="none"
                      stroke={c.ink}
                      strokeWidth={1.7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </Pressable>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                {!!title && (
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    accessibilityRole="header"
                    style={{
                      fontFamily: 'EntryDisplay',
                      color: c.ink,
                      fontSize: back ? 17 : 28,
                      letterSpacing: back ? -0.4 : -1,
                      textAlign: back ? 'center' : 'left',
                    }}
                  >
                    {title}
                  </Text>
                )}
                {!!subtitle && (
                  <Text
                    numberOfLines={1}
                    style={[
                      s.small,
                      {
                        fontSize: 14,
                        color: c.muted,
                        textAlign: back ? 'center' : 'left',
                      },
                    ]}
                  >
                    {subtitle}
                  </Text>
                )}
              </View>
              {right ?? (back ? <View style={{ width: 48 }} /> : null)}
            </View>
          )}
          {hero}
          {content}
          {footer}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Theme.Provider>
  )
}

export function Segments({
  options,
  value,
  change,
}: {
  options: string[]
  value: string
  change: (v: string) => void
}) {
  const c = usePalette()
  return (
    <View style={[s.row, { gap: 6 }]}>
      {options.map((item) => (
        <Pressable
          key={item}
          accessibilityRole="tab"
          accessibilityState={{ selected: value === item }}
          onPress={() => change(item)}
          style={[
            s.button,
            {
              paddingHorizontal: 4,
              flex: 1,
              backgroundColor: item === value ? c.ink : c.card,
            },
          ]}
        >
          <Text style={[s.label, { color: item === value ? c.bg : c.ink }]}>
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

export function MetricGrid({ items }: { items: [string, string][] }) {
  const c = usePalette()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([label, value]) => {
        const color = c.ink
        return (
          <View
            key={label}
            style={[
              s.card,
              {
                flexBasis: '46%',
                flexGrow: 1,
                backgroundColor: c.card,
              },
            ]}
          >
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={{ fontFamily: 'EntryDisplay', fontSize: 26, color }}
            >
              {value}
            </Text>
            <Text style={[s.small, { color }]}>{label}</Text>
          </View>
        )
      })}
    </View>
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
  const c = usePalette()
  return <View style={[s.card, { backgroundColor: c.card }]}>{children}</View>
}

export function GroupRow({
  children,
  first,
}: {
  children: ReactNode
  first: boolean
}) {
  const c = usePalette()
  return (
    <View
      style={{
        gap: 4,
        paddingTop: first ? 0 : 12,
        borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
        borderColor: c.line,
      }}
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
            borderColor: focused ? colors.primary : 'transparent',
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
  const c = usePalette()
  const danger = /^(Delete|Revoke|Sign out|Disconnect)/.test(title)
  const primary =
    /^(Edit task|Save|Create|Continue|Finish|Start day|End day|Keep working|Change password|Update|Resume|Pause|Complete|Sign in)/.test(
      title,
    )
  const ink = danger ? c.bad : primary ? c.bg : c.ink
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
          backgroundColor: primary ? c.ink : c.raise,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <Text
          style={{ fontFamily: 'InterMedium', textAlign: 'center', color: ink }}
        >
          {title}
        </Text>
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
  center: { alignItems: 'center', gap: 12, paddingVertical: 16 },
  field: {
    fontFamily: 'Inter',
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
  },
  action: {
    ...s.button,
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
})

export function Heading({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontFamily: 'EntryDisplay',
        fontSize: 16,
        letterSpacing: -0.4,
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
