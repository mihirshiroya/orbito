import { useState } from 'react'
import { ScrollView, View, Pressable, Text } from 'react-native'
import { router } from 'expo-router'
import {
  clean,
  entries,
  sections,
  skillProgress,
  type Values,
  type Entry,
} from '../../../Frontend/src/pages/preferences/model'
import {
  Action,
  Body,
  Card,
  Feedback,
  Field,
  Heading,
  Screen,
  useTheme,
} from './ui'
import { useSession } from './session'

const options: Record<string, string[]> = {
  personality: ['Friendly', 'Professional', 'Strict'],
  assistance: ['Proactive', 'On demand'],
  reminders: ['Never', 'Weekly', 'Daily', 'Twice a day', 'Hourly'],
  reminderMinutes: ['5', '10', '15', '30'],
}
function Choices({
  label,
  items,
  value,
  change,
}: {
  label: string
  items: string[]
  value: string
  change: (v: string) => void
}) {
  const c = useTheme()
  return (
    <View>
      <Body>{label}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {items.map((item) => (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: value === item }}
            key={item}
            onPress={() => change(item)}
            style={{
              borderRadius: 8,
              borderWidth: 1,
              borderColor: value === item ? c.primary : c.border,
              minHeight: 48,
              padding: 12,
              backgroundColor: value === item ? c.surface : c.canvas,
            }}
          >
            <Text style={{ color: c['text-primary'] }}>
              {item || 'No preference'}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}
export function Editor({ setup = false }: { setup?: boolean }) {
  const { account, save } = useSession()
  const [draft, setDraft] = useState<Values>({})
  const [step, jump] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!account) return null
  const { preferences } = account
  const values = { ...preferences.fields, ...draft }
  const current = sections[step]
  const last = step === sections.length - 1
  function close() {
    router.canGoBack() ? router.back() : router.replace('/profile')
  }
  async function submit(skip = false) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await save(skip ? {} : clean(draft), setup)
      if (!setup) close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen light={setup}>
      <View style={{ gap: 12 }} key={step}>
        <Body>
          {setup ? 'Getting started' : 'Preferences'} · Step {step + 1} of{' '}
          {sections.length}
        </Body>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {sections.map((s, i) => (
            <View
              key={s.title}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 4,
                backgroundColor: i <= step ? '#427E87' : '#D0E0E3',
              }}
            />
          ))}
        </View>
        <Heading>{current.title}</Heading>
        {!setup && (
          <ScrollView horizontal>
            {sections.map((s, i) => (
              <Pressable
                key={s.title}
                onPress={() => jump(i)}
                style={{ padding: 12, minHeight: 48 }}
              >
                <Body>{s.title}</Body>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {current.fields.map(([field, label, hint]) => {
          const set = (v: string | Entry[]) =>
            setDraft((old) => ({ ...old, [field]: v }))
          const value = String(values[field] ?? '')
          if (options[field])
            return (
              <Choices
                key={field}
                label={label}
                value={value}
                change={set}
                items={
                  field === 'reminderMinutes'
                    ? options[field]
                    : ['', ...options[field]]
                }
              />
            )
          if (field === 'resources')
            return value ? (
              <Body key={field}>
                {label} · {value}
              </Body>
            ) : null
          if (step === 2 || field === 'name' || field === 'occupation')
            return (
              <Field
                key={field}
                label={label}
                value={value}
                maxLength={1500}
                placeholder={
                  step === 2
                    ? /Wake|Sleep/.test(field)
                      ? '07:00'
                      : '09:00–17:00'
                    : undefined
                }
                onChangeText={set}
              />
            )
          const rows = entries(values, field)
          return (
            <Card key={field}>
              <Body>{label}</Body>
              {rows.map((item, i) => {
                const patch = (data: Partial<Entry>) =>
                  set(
                    rows.map((row, j) => (i === j ? { ...row, ...data } : row)),
                  )
                const streak = preferences.habitStreaks[field]?.[i]
                return (
                  <View key={i} style={{ gap: 8 }}>
                    <Field
                      label={label + ' ' + (i + 1)}
                      placeholder={hint}
                      maxLength={1500}
                      value={item.name}
                      onChangeText={(name) => patch({ name })}
                    />
                    {step === 1 && (
                      <>
                        <Field
                          label="Target date"
                          placeholder="YYYY-MM-DD"
                          value={item.date || ''}
                          onChangeText={(date) => patch({ date })}
                        />
                        <Action
                          title={
                            item.completed ? 'Reopen goal' : 'Mark complete'
                          }
                          onPress={() => patch({ completed: !item.completed })}
                        />
                      </>
                    )}
                    {streak !== undefined &&
                      preferences.fields[field] === values[field] && (
                        <Body>{streak} day streak</Body>
                      )}
                    {step === 4 && (
                      <>
                        <Field
                          label="Progress (%)"
                          keyboardType="number-pad"
                          value={String(skillProgress(item, field))}
                          onChangeText={(v) =>
                            patch({
                              progress: Math.min(
                                100,
                                Number(v.replace(/\D/g, '')),
                              ),
                            })
                          }
                        />
                        <Field
                          label="Resources, one per line"
                          multiline
                          value={item.resources?.join('\n') || ''}
                          onChangeText={(v) =>
                            patch({ resources: v.split('\n') })
                          }
                        />
                      </>
                    )}
                    <Action
                      title="Remove"
                      onPress={() => set(rows.filter((_, j) => j !== i))}
                    />
                  </View>
                )
              })}
              <Action
                title={'Add to ' + label}
                disabled={rows.length >= 100}
                onPress={() => set([...rows, { name: '' }])}
              />
            </Card>
          )
        })}
        {error ? <Feedback kind="error" message={error} /> : null}
        {setup && !last ? (
          <Action title="Continue" onPress={() => jump(step + 1)} />
        ) : (
          <Action
            title={setup ? 'Finish setup' : 'Save changes'}
            busy={busy}
            onPress={() => submit()}
          />
        )}
        {setup && step > 0 && (
          <Action title="Back" disabled={busy} onPress={() => jump(step - 1)} />
        )}
        <Action
          title={setup ? 'Skip setup' : 'Cancel'}
          disabled={busy}
          onPress={() => (setup ? submit(true) : close())}
        />
      </View>
    </Screen>
  )
}
