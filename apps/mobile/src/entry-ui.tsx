import { useState, type ReactNode } from 'react'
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
  type TextInputProps,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Canvas, Circle, Group, Oval, Path } from '@shopify/react-native-skia'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from 'lucide-react-native'
import brand from './brand.json'

export const accent = '#12695F'
const ink = '#192D2B',
  muted = '#53635F',
  rule = '#D5DDDA',
  paper = '#FCFCF9'
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: paper },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 22,
    flexGrow: 1,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontFamily: 'Outfit',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
    color: ink,
  },
  text: { fontFamily: 'Inter', fontSize: 16, lineHeight: 24, color: muted },
  label: {
    fontFamily: 'InterMedium',
    fontSize: 14,
    lineHeight: 20,
    color: ink,
  },
  button: {
    fontFamily: 'InterMedium',
    fontSize: 16,
    lineHeight: 22,
    color: accent,
    flexShrink: 1,
  },
  box: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C8D2CF',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
  },
  group: { gap: 14, borderTopWidth: 1, borderColor: rule, paddingTop: 20 },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: rule,
    gap: 8,
  },
})

export function Page({
  children,
  footer,
}: {
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.content}
        >
          {children}
        </ScrollView>
        {footer && <View style={styles.footer}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

// The satellite moves along the outer ellipse as each setup step opens.
function Orbit({ phase }: { phase: number }) {
  const angle = phase * Math.PI * 2 - 1.25
  return (
    <Canvas
      accessible={false}
      pointerEvents="none"
      style={{ width: 142, height: 92 }}
    >
      <Group origin={{ x: 71, y: 46 }} transform={[{ rotate: -0.42 }]}>
        {[65, 51, 37].map((r) => (
          <Oval
            key={r}
            x={71 - r}
            y={46 - r * 0.48}
            width={r * 2}
            height={r * 0.96}
            style="stroke"
            strokeWidth={1}
            color="#ABB9B5"
          />
        ))}
        <Circle cx={71} cy={46} r={22} color={paper} />
        <Circle cx={71} cy={46} r={20} color={ink} />
        {[-14, -9, -4, 1, 6, 11, 16].map((y) => {
          const d = Math.sqrt(380 - y * y)
          return (
            <Path
              key={y}
              path={`M ${71 - d} ${46 + y} Q 71 ${51 + y} ${71 + d} ${46 + y}`}
              style="stroke"
              strokeWidth={1.1}
              color={paper}
            />
          )
        })}
        <Circle
          cx={71 + 65 * Math.cos(angle)}
          cy={46 + 31.2 * Math.sin(angle)}
          r={5}
          color={ink}
        />
        <Circle cx={20} cy={46} r={3} color={ink} />
      </Group>
      <Path
        path="M111 65 L113 71 L119 73 L113 75 L111 81 L109 75 L103 73 L109 71 Z M34 9 L35 13 L39 14 L35 15 L34 19 L33 15 L29 14 L33 13 Z"
        color={ink}
      />
    </Canvas>
  )
}
export function Intro({
  title,
  description,
  step = 0,
  total = 0,
}: {
  title: string
  description: string
  step?: number
  total?: number
}) {
  return (
    <View style={{ gap: 10 }}>
      <View
        style={[
          styles.row,
          { justifyContent: 'space-between', flexWrap: 'wrap' },
        ]}
      >
        <View style={styles.row}>
          <Canvas accessible={false} style={{ width: 32, height: 32 }}>
            <Group transform={[{ scale: 32 / 75 }]}>
              {brand.paths.map((path) => (
                <Path key={path} path={path} color={ink} />
              ))}
            </Group>
          </Canvas>
          <Text style={[styles.text, { fontFamily: 'Outfit', color: ink }]}>
            Orbito
          </Text>
        </View>
        <Orbit phase={total ? step / total : 0} />
      </View>
      {total > 0 && (
        <View style={{ gap: 10, marginBottom: 10 }}>
          <View style={styles.row}>
            {Array.from({ length: total }, (_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: i <= step ? accent : rule,
                }}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: accent }]}>
            Step {step + 1} of {total}
          </Text>
        </View>
      )}
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{description}</Text>
    </View>
  )
}
export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>
}
export function Section({ children }: { children: ReactNode }) {
  return <View style={styles.group}>{children}</View>
}
export function Input({
  label,
  secureTextEntry,
  ...props
}: TextInputProps & { label: string }) {
  const [focused, focus] = useState(false),
    [show, reveal] = useState(false)
  const Icon = show ? EyeOff : Eye
  return (
    <View style={{ gap: 8, flexShrink: 1 }}>
      <Label>{label}</Label>
      <View style={[styles.box, focused && { borderColor: accent }]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#71817D"
          selectionColor={accent}
          {...props}
          onFocus={() => focus(true)}
          onBlur={() => focus(false)}
          secureTextEntry={secureTextEntry && !show}
          style={[
            styles.text,
            {
              flex: 1,
              color: ink,
              minHeight: props.multiline ? 92 : 52,
              paddingHorizontal: 14,
              paddingVertical: 12,
              textAlignVertical: props.multiline ? 'top' : 'center',
            },
          ]}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={show ? 'Hide password' : 'Show password'}
            onPress={() => reveal(!show)}
            style={{ padding: 14 }}
          >
            <Icon size={20} color={muted} />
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
}: {
  caption?: string
  title: string
  onPress: () => void
  busy?: boolean
  disabled?: boolean
  kind?: 'primary' | 'outline' | 'link'
}) {
  const primary = kind === 'primary',
    link = kind === 'link'
  const Icon =
    title === 'Back'
      ? ArrowLeft
      : title.startsWith('Add to ')
        ? Plus
        : title === 'Remove'
          ? Trash2
          : null
  const color = primary ? 'white' : link ? accent : ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: link ? 44 : 54,
          alignSelf: link ? 'flex-start' : 'stretch',
          justifyContent: primary ? 'space-between' : 'center',
          paddingHorizontal: link ? 0 : 18,
          paddingVertical: 8,
          borderRadius: 12,
          backgroundColor: primary ? accent : 'transparent',
          borderWidth: kind === 'outline' ? 1 : 0,
          borderColor: rule,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {Icon && <Icon size={18} color={color} />}
      <Text style={[styles.button, { color }]}>{caption ?? title}</Text>
      {busy ? (
        <ActivityIndicator color={color} />
      ) : primary ? (
        <ArrowRight size={20} color={color} />
      ) : null}
    </Pressable>
  )
}
export function Chip({
  name,
  checked,
  onPress,
  multiple = false,
}: {
  name: string
  checked: boolean
  onPress: () => void
  multiple?: boolean
}) {
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[
        styles.row,
        {
          paddingHorizontal: 14,
          paddingVertical: 10,
          minHeight: 44,
          maxWidth: '100%',
          borderRadius: 22,
          borderWidth: 1,
          borderColor: checked ? accent : rule,
          backgroundColor: checked ? '#E5F2EF' : paper,
        },
      ]}
    >
      {checked && <Check size={16} color={accent} />}
      <Text
        style={[styles.label, { color: checked ? accent : ink, flexShrink: 1 }]}
      >
        {name}
      </Text>
    </Pressable>
  )
}
export function Notice({ message }: { message: string }) {
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.label, { color: accent }]}
    >
      {message}
    </Text>
  )
}
