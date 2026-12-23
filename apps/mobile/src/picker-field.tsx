import { useState } from 'react'
import { View, Text, Pressable, Platform, Keyboard, Modal } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { CalendarDays, Clock3, X } from 'lucide-react-native'
import { dayKey } from './calendar'
import { useTheme } from './ui'

export function PickerField({
  entry,
  mode,
  label,
  value,
  onChange,
  required,
  context,
}: {
  entry?: { ink: string; card: string; accent: string; muted: string }
  mode: 'date' | 'time'
  label: string
  value: string
  onChange: (s: string) => void
  required?: boolean
  context?: string
}) {
  const theme = useTheme()
  const c = entry
    ? {
        ...theme,
        'text-primary': entry.ink,
        'text-secondary': entry.muted,
        primary: entry.accent,
        surface: entry.card,
      }
    : theme
  const [draft, setDraft] = useState<Date>()
  const name = context ? context + ' ' + label : label
  const date = mode === 'date'
  const Icon = date ? CalendarDays : Clock3
  const selected = new Date(
    date ? value + 'T12:00:00' : '2000-01-01T' + value + ':00',
  )
  const valid = Number.isFinite(selected.getTime())
  function commit(d: Date) {
    onChange(
      date
        ? dayKey(d)
        : [d.getHours(), d.getMinutes()]
            .map((n) => String(n).padStart(2, '0'))
            .join(':'),
    )
    setDraft(undefined)
  }
  const picker = (
    <>
      {draft && (
        <DateTimePicker
          mode={mode}
          value={draft}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          is24Hour
          onChange={(event, d) => {
            if (event.type !== 'set' || !d) setDraft(undefined)
            else if (Platform.OS === 'ios') setDraft(d)
            else commit(d)
          }}
        />
      )}
      {draft && Platform.OS === 'ios' && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          {['Cancel', 'Done'].map((action) => (
            <Pressable
              key={action}
              accessibilityRole="button"
              accessibilityLabel={action + ' ' + name}
              onPress={() =>
                action === 'Done' ? commit(draft) : setDraft(undefined)
              }
              style={{ paddingVertical: 12 }}
            >
              <Text style={{ color: c.primary, fontSize: 16 }}>{action}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  )
  return (
    <View style={{ gap: 6 }}>
      {!(entry && (date || context)) && (
        <Text
          style={{
            fontFamily: 'InterMedium',
            fontSize: 14,
            color: c['text-primary'],
          }}
        >
          {label}
        </Text>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 20,
          borderWidth: 0,
          borderColor: c.border,
          backgroundColor: entry
            ? date
              ? undefined
              : c.surface
            : c.background,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name}
          accessibilityValue={{ text: value || 'Unset' }}
          onPress={() => {
            Keyboard.dismiss()
            setDraft(valid ? selected : new Date())
          }}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: entry && date ? 44 : 56,
            paddingHorizontal: 10,
            gap: 7,
          }}
        >
          <Icon size={17} color={c.primary} />
          <Text style={{ flex: 1, fontSize: 16, color: c['text-primary'] }}>
            {valid && date
              ? selected.toLocaleDateString()
              : value ||
                (entry ? (date ? 'Target date' : 'Set time') : 'Select')}
          </Text>
        </Pressable>
        {value && !required && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Clear ' + name}
            onPress={() => {
              setDraft(undefined)
              onChange('')
            }}
            style={{ padding: 12 }}
          >
            <X size={17} color={c['text-secondary']} />
          </Pressable>
        )}
      </View>
      {entry && draft && Platform.OS === 'ios' ? (
        <Modal
          transparent
          animationType="slide"
          onRequestClose={() => setDraft(undefined)}
        >
          <View
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: '#0009',
            }}
          >
            <Pressable
              accessibilityLabel="Dismiss picker"
              accessibilityRole="button"
              style={{ flex: 1 }}
              onPress={() => setDraft(undefined)}
            />
            <View
              style={{
                padding: 24,
                paddingBottom: 36,
                backgroundColor: entry.card,
                borderTopLeftRadius: 36,
                borderTopRightRadius: 36,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontFamily: 'EntryDisplay',
                  color: entry.ink,
                }}
              >
                {name}
              </Text>
              {picker}
            </View>
          </View>
        </Modal>
      ) : (
        picker
      )}
    </View>
  )
}
