import { useState } from 'react'
import { View, Text, Pressable, Platform, Keyboard } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { CalendarDays, Clock3, X } from 'lucide-react-native'
import { dayKey } from './calendar'
import { useTheme } from './ui'

export function PickerField({
  mode,
  label,
  value,
  onChange,
  required,
  context,
}: {
  mode: 'date' | 'time'
  label: string
  value: string
  onChange: (s: string) => void
  required?: boolean
  context?: string
}) {
  const c = useTheme()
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
  return (
    <View style={{ gap: 6 }}>
      <Text
        style={{
          fontFamily: 'InterMedium',
          fontSize: 14,
          color: c['text-primary'],
        }}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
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
            minHeight: 48,
            paddingHorizontal: 10,
            gap: 7,
          }}
        >
          <Icon size={17} color={c.primary} />
          <Text style={{ flex: 1, fontSize: 16, color: c['text-primary'] }}>
            {valid && date ? selected.toLocaleDateString() : value || 'Select'}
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
    </View>
  )
}
