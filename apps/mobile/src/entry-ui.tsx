import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Modal,
  Image,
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
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react-native'
import Svg, { Path, Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import brand from './brand.json'

export function useEntryColors() {
  const dark = useColorScheme() === 'dark'
  const t = dark ? brand.dark : brand.light
  return {
    dark,
    accent: t.primary,
    ink: t['text-primary'],
    muted: dark ? '#b0b6b6' : '#4f666b',
    on: dark ? '#0d0d0d' : 'white',
    card: dark ? '#1c2020' : '#eaf2f4',
    sheet: dark ? '#111414' : '#f9fcfc',
    raise: dark ? '#2a2f2f' : 'white',
    bg: dark ? 'black' : '#e3edef',
    bad: dark ? '#fca5a5' : '#b91c1c',
    badSoft: dark ? '#3b1212' : '#fee2e2',
  }
}
export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  heading: { fontFamily: 'EntryDisplay', fontSize: 28, lineHeight: 35 },
  text: { fontFamily: 'Inter', fontSize: 14, lineHeight: 21 },
  sheet: { flexGrow: 1, borderTopLeftRadius: 36, borderTopRightRadius: 36 },
  circle: {
    height: 48,
    width: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    minHeight: 56,
    borderRadius: 100,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
})
export function Logo({ size = 32, color = 'white' }) {
  return (
    <Svg width={size} height={size} viewBox={brand.viewBox}>
      {brand.paths.map((d) => (
        <Path key={d} d={d} fill={color} />
      ))}
    </Svg>
  )
}
export function Photo({ full = false }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, !full && { height: 300 }]}
    >
      <Image
        source={require('../assets/auth.jpg')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="shade" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset="0" stopColor="black" stopOpacity={full ? 0 : 0.7} />
            <Stop
              offset={full ? '55%' : '50%'}
              stopColor="black"
              stopOpacity={full ? 0.55 : 0.45}
            />
            <Stop
              offset={full ? '85%' : '100%'}
              stopColor="black"
              stopOpacity={full ? 1 : 0}
            />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
    </View>
  )
}
export function Page({
  children,
  footer,
  header,
  photo = false,
}: {
  children: ReactNode
  header: ReactNode
  footer?: ReactNode
  photo?: boolean
}) {
  const c = useEntryColors()
  return (
    <View style={{ flex: 1, backgroundColor: photo ? 'black' : c.bg }}>
      <StatusBar style={photo || c.dark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {photo && <Photo />}
          <SafeAreaView edges={['top', 'left', 'right']}>{header}</SafeAreaView>
          <SafeAreaView
            edges={footer ? ['left', 'right'] : ['left', 'right', 'bottom']}
            style={[styles.sheet, { backgroundColor: c.sheet }]}
          >
            <View
              style={{
                paddingHorizontal: photo ? 20 : 16,
                paddingTop: photo ? 28 : 24,
                paddingBottom: 28,
                gap: 20,
                flexGrow: 1,
              }}
            >
              {children}
            </View>
          </SafeAreaView>
        </ScrollView>
        {footer && (
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            style={{ backgroundColor: c.sheet }}
          >
            <View style={{ padding: 16, gap: 8 }}>{footer}</View>
          </SafeAreaView>
        )}
      </KeyboardAvoidingView>
    </View>
  )
}
export function AuthHeader({
  headline,
  back,
}: {
  headline: string
  back?: () => void
}) {
  return (
    <View
      style={{ minHeight: 230, padding: 16, gap: 20, alignItems: 'flex-start' }}
    >
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={back}
          style={[styles.circle, { backgroundColor: '#0008' }]}
        >
          <ArrowLeft size={20} color="white" />
        </Pressable>
      ) : (
        <View
          style={[
            styles.row,
            {
              height: 48,
              borderRadius: 24,
              backgroundColor: '#0008',
              paddingHorizontal: 16,
            },
          ]}
        >
          <Logo size={24} />
          <Text
            style={{ color: 'white', fontFamily: 'EntryDisplay', fontSize: 18 }}
          >
            Orbito
          </Text>
        </View>
      )}
      <Text style={[styles.heading, { color: 'white', lineHeight: 32 }]}>
        {headline}
      </Text>
    </View>
  )
}
export function Intro({
  title,
  step,
  total,
}: {
  title: string
  step: number
  total: number
}) {
  const c = useEntryColors()
  return (
    <View style={{ gap: 2 }}>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Setup progress"
        accessibilityValue={{ min: 0, max: total, now: step + 1 }}
        style={{ flexDirection: 'row', gap: 6, marginBottom: 14 }}
      >
        {Array.from({ length: total }, (_, i) => (
          <View
            key={i}
            style={{
              height: 6,
              flex: 1,
              borderRadius: 3,
              backgroundColor: i <= step ? c.accent : c.raise,
            }}
          />
        ))}
      </View>
      <Text style={[styles.text, { color: c.muted }]}>
        Step {step + 1} of {total}
      </Text>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: c.ink }]}
      >
        {title}
      </Text>
    </View>
  )
}
export function Label({ children }: { children: ReactNode }) {
  const c = useEntryColors()
  return (
    <Text style={[styles.text, { color: c.ink, fontFamily: 'InterMedium' }]}>
      {children}
    </Text>
  )
}
export function Section({ children }: { children: ReactNode }) {
  return <View style={{ gap: 10 }}>{children}</View>
}
export function Input({
  label,
  secureTextEntry,
  hideLabel = false,
  ...props
}: TextInputProps & { label: string; hideLabel?: boolean }) {
  const c = useEntryColors()
  const [focused, focus] = useState(false),
    [show, reveal] = useState(false)
  const Icon = show ? EyeOff : Eye
  return (
    <View style={{ gap: 8, flexShrink: 1 }}>
      {!hideLabel && <Label>{label}</Label>}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 20,
          backgroundColor: c.card,
          borderWidth: 1.5,
          borderColor: focused ? c.accent : 'transparent',
        }}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          selectionColor={c.accent}
          {...props}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          secureTextEntry={secureTextEntry && !show}
          style={{
            fontFamily: 'Inter',
            fontSize: 16,
            flex: 1,
            color: c.ink,
            minHeight: props.multiline ? 92 : 53,
            paddingHorizontal: 18,
            paddingVertical: 12,
            textAlignVertical: props.multiline ? 'top' : 'center',
          }}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              (show ? 'Hide ' : 'Show ') + label.toLowerCase()
            }
            onPress={() => reveal(!show)}
            style={{ padding: 14 }}
          >
            <Icon size={20} color={c.muted} />
          </Pressable>
        )}
      </View>
    </View>
  )
}
export function Button({
  caption,
  title,
  onPress,
  busy = false,
  disabled = false,
  kind = 'link',
  icon,
}: {
  caption?: string
  title: string
  onPress: () => void
  busy?: boolean
  disabled?: boolean
  kind?: 'primary' | 'outline' | 'link'
  icon?: ReactNode
}) {
  const c = useEntryColors(),
    primary = kind === 'primary',
    back = title === 'Back',
    skip = title === 'Skip setup',
    remove = title === 'Remove'
  const color = primary
    ? c.on
    : remove
      ? c.bad
      : back || skip || kind === 'outline'
        ? c.ink
        : c.accent
  const Icon = back
    ? ArrowLeft
    : remove
      ? Trash2
      : title.startsWith('Add to ')
        ? Plus
        : null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        {
          opacity: pressed || disabled ? 0.6 : 1,
          backgroundColor: primary
            ? c.accent
            : back || skip
              ? c.raise
              : kind === 'outline'
                ? c.card
                : 'transparent',
        },
        kind === 'link' && { minHeight: 44, paddingHorizontal: skip ? 18 : 0 },
        (back || remove) && styles.circle,
        title.startsWith('Add to ') && { alignSelf: 'flex-start' },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon}
          {Icon && <Icon size={19} color={color} />}
          {!back && !remove && (
            <Text
              style={{
                color,
                fontFamily: kind === 'link' ? 'InterMedium' : 'EntryDisplay',
                fontSize: kind === 'link' ? 14 : 16,
              }}
            >
              {caption ?? title}
            </Text>
          )}
          {title === 'Continue' && <ArrowRight color={color} size={18} />}
        </>
      )}
    </Pressable>
  )
}
export function Chip({
  name,
  checked,
  onPress,
  multiple = false,
  caption,
}: {
  name: string
  checked: boolean
  onPress: () => void
  multiple?: boolean
  caption?: string
}) {
  const c = useEntryColors()
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[
        styles.row,
        {
          minHeight: 44,
          paddingHorizontal: 16,
          borderRadius: 99,
          backgroundColor: checked ? c.accent : c.card,
        },
      ]}
    >
      {multiple && checked && <Check size={16} color={c.on} />}
      <Text
        style={{
          fontFamily: 'InterMedium',
          fontSize: 14,
          color: checked ? c.on : c.ink,
        }}
      >
        {caption ?? name}
      </Text>
    </Pressable>
  )
}
export function Notice({
  message,
  success = false,
}: {
  message: string
  success?: boolean
}) {
  const c = useEntryColors()
  return (
    <Text
      accessibilityRole="alert"
      style={[
        styles.text,
        {
          padding: 16,
          borderRadius: 24,
          color: success ? c.ink : c.bad,
          backgroundColor: success ? c.card : c.badSoft,
        },
      ]}
    >
      {message}
    </Text>
  )
}
export function SelectionSheet({
  label,
  summary,
  children,
  selected = [],
}: {
  label: string
  summary: string
  children: ReactNode
  selected?: string[]
}) {
  const c = useEntryColors()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <Section>
      <Label>{label}</Label>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityValue={{ text: summary }}
        onPress={() => setOpen(true)}
        style={[
          styles.row,
          {
            backgroundColor: c.card,
            borderRadius: 20,
            minHeight: 56,
            paddingHorizontal: 20,
          },
        ]}
      >
        <Text
          style={{ fontSize: 16, fontFamily: 'Inter', color: c.ink, flex: 1 }}
        >
          {summary}
        </Text>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d="m6 9 6 6 6-6" stroke={c.muted} strokeWidth={2} fill="none" />
        </Svg>
      </Pressable>
      {!!selected.length && (
        <View style={styles.wrap}>
          {selected.map((name, i) => (
            <Text
              key={i}
              style={[
                styles.text,
                {
                  color: c.ink,
                  backgroundColor: c.card,
                  borderRadius: 16,
                  overflow: 'hidden',
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                },
              ]}
            >
              {name}
            </Text>
          ))}
        </View>
      )}
      <Modal
        transparent
        animationType="slide"
        visible={open}
        onRequestClose={close}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: '#0009',
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss"
            onPress={close}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            style={{
              maxHeight: '90%',
              backgroundColor: c.sheet,
              borderTopLeftRadius: 36,
              borderTopRightRadius: 36,
              padding: 20,
              gap: 16,
            }}
          >
            <Text style={[styles.heading, { fontSize: 24, color: c.ink }]}>
              {label}
            </Text>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 16 }}
            >
              {children}
            </ScrollView>
            <Button title="Done" kind="primary" onPress={close} />
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </Section>
  )
}
