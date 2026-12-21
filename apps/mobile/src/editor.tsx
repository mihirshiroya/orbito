import * as EntryUI from './entry-ui'
import { useState } from 'react'
import { ScrollView, View, Pressable, Text } from 'react-native'
import { router } from 'expo-router'
import {
  clean,
  entries,
  sections,
  skillProgress,
  moveSkill,
  skillColumns,
  type Values,
  type Entry,
} from '../../../Frontend/src/pages/preferences/model'
import {
  Action as DefaultAction,
  Body as DefaultBody,
  Card as DefaultCard,
  Feedback,
  Field as DefaultField,
  Heading,
  Screen,
  useTheme,
} from './ui'
import { Progress } from './progress'
import { useSession } from './session'

const occupations = [
  'Student',
  'Developer',
  'Designer',
  'Entrepreneur',
  'Freelancer',
  'Educator',
  'Researcher',
  'Manager',
  'Healthcare professional',
  'Writer',
  'Consultant',
  'Job seeker',
]
const interests = [
  'Art',
  'Business',
  'Design',
  'Finance',
  'Fitness',
  'Languages',
  'Literature',
  'Music',
  'Photography',
  'Science',
  'Technology',
  'Travel',
  'Writing',
]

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
  const Body = DefaultBody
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
function SetupChoices({
  items,
  label,
  value,
  change,
}: React.ComponentProps<typeof Choices>) {
  return (
    <View style={{ gap: 10 }}>
      <EntryUI.Label>{label}</EntryUI.Label>
      <View style={EntryUI.styles.wrap}>
        {items.map((item) => (
          <EntryUI.Chip
            key={item}
            name={item || 'No preference'}
            checked={item === value}
            onPress={() => change(item)}
          />
        ))}
      </View>
    </View>
  )
}
const prompts = [
  [
    'About you',
    'Choose a role and any interests you’d like to include. You can edit these later.',
  ],
  ['Your goals', 'Add a goal in any category. Target dates are optional.'],
  [
    'Your routine',
    'Use 24-hour time for your usual schedule. Leave any hours you don’t track blank.',
  ],
  [
    'Your habits',
    'Choose what to keep, build or cut back on. Set how often to check in during a task.',
  ],
  [
    'Your skills',
    'Add a skill or course to track progress and save resources.',
  ],
  ['Your preferences', 'Choose how you’d like to receive help and reminders.'],
]

export function Editor({ setup = false }: { setup?: boolean }) {
  const { account, save, load } = useSession()
  const [baseline] = useState(account?.preferences)
  const [draft, setDraft] = useState<Values>({})
  const [step, jump] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!account || !baseline) return null
  const preferences = baseline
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
      await save(skip ? {} : clean(draft), setup, baseline, skip)
      if (!setup) close()
    } catch (e) {
      void load().catch(() => {})
      setError(e instanceof Error ? e.message : 'Unable to save')
    } finally {
      setBusy(false)
    }
  }
  const Action = setup ? EntryUI.Button : DefaultAction
  const Card = setup ? EntryUI.Section : DefaultCard
  const Body = setup ? EntryUI.Label : DefaultBody
  const Field = setup ? EntryUI.Input : DefaultField
  const Options = setup ? SetupChoices : Choices
  const fields = current.fields.map(([field, label, hint]) => {
    const set = (v: string | Entry[]) =>
      setDraft((old) => ({ ...old, [field]: v }))
    const value = String(values[field] ?? '')
    if (options[field])
      return (
        <Options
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
    if (field === 'occupation')
      return (
        <Card key={field}>
          <Options
            items={occupations}
            label={label}
            value={value}
            change={set}
          />
          <Field
            label="Occupation or custom role"
            value={value}
            onChangeText={set}
          />
        </Card>
      )
    if (step === 2 && /Work|Study/.test(field)) {
      const range = value.split('–')
      return (
        <Card key={field}>
          <Body>{label}</Body>
          <View style={setup ? { flexDirection: 'row', gap: 12 } : { gap: 12 }}>
            {['Start', 'End'].map((side, i) => (
              <View key={side} style={setup ? { flex: 1 } : undefined}>
                <Field
                  label={side}
                  placeholder="HH:MM"
                  value={range[i] || ''}
                  onChangeText={(v) => {
                    const start = i === 0 ? v : range[0] || ''
                    const end = i === 1 ? v : range[1] || ''
                    set(start || end ? start + '–' + end : '')
                  }}
                />
              </View>
            ))}
          </View>
        </Card>
      )
    }
    if (step === 2 || field === 'name')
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
        {setup ? (
          <View
            style={[EntryUI.styles.wrap, { justifyContent: 'space-between' }]}
          >
            <Body>{label}</Body>
            <EntryUI.Button
              kind="link"
              title={'Add to ' + label}
              caption="Add"
              disabled={rows.length >= 100}
              onPress={() => set([...rows, { name: '' }])}
            />
          </View>
        ) : (
          <Body>{label}</Body>
        )}
        {field === 'interests' && (
          <View
            style={
              setup
                ? EntryUI.styles.wrap
                : { flexDirection: 'row', flexWrap: 'wrap' }
            }
          >
            {interests.map((name) => {
              const checked = rows.some((item) => item.name === name)
              if (setup)
                return (
                  <EntryUI.Chip
                    multiple
                    key={name}
                    name={name}
                    checked={checked}
                    onPress={() =>
                      set(
                        checked
                          ? rows.filter((item) => item.name !== name)
                          : [...rows, { name }],
                      )
                    }
                  />
                )
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={{ minHeight: 48, padding: 10 }}
                  onPress={() =>
                    set(
                      checked
                        ? rows.filter((item) => item.name !== name)
                        : [...rows, { name }],
                    )
                  }
                >
                  <Body>
                    {checked ? '☑' : '☐'} {name}
                  </Body>
                </Pressable>
              )
            })}
          </View>
        )}
        {rows.map((item, i) => {
          const patch = (data: Partial<Entry>) =>
            set(rows.map((row, j) => (i === j ? { ...row, ...data } : row)))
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
                    title={item.completed ? 'Reopen goal' : 'Mark complete'}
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
                  <Progress
                    solid={setup ? EntryUI.accent : undefined}
                    label={item.name + ' progress'}
                    value={skillProgress(item, field)}
                    change={(progress) => patch({ progress })}
                  />
                  <Options
                    label="Skill stage"
                    items={skillColumns.map((col) => col[1])}
                    value={label}
                    change={(next) => {
                      const target = skillColumns.find(
                        (col) => col[1] === next,
                      )?.[0]
                      if (!target || target === field) return
                      const changes = moveSkill(values, field, i, target)
                      if (changes) setDraft((old) => ({ ...old, ...changes }))
                      else
                        setError(
                          item.name.trim()
                            ? 'Destination is full.'
                            : 'Enter a skill name first.',
                        )
                    }}
                  />
                  <Field
                    label="Progress (%)"
                    keyboardType="number-pad"
                    value={String(skillProgress(item, field))}
                    onChangeText={(v) =>
                      patch({
                        progress: Math.min(100, Number(v.replace(/\D/g, ''))),
                      })
                    }
                  />
                  <Field
                    label="Resources, one per line"
                    multiline
                    value={item.resources?.join('\n') || ''}
                    onChangeText={(v) => patch({ resources: v.split('\n') })}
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
        {!setup && (
          <Action
            title={'Add to ' + label}
            disabled={rows.length >= 100}
            onPress={() => set([...rows, { name: '' }])}
          />
        )}
      </Card>
    )
  })
  if (setup)
    return (
      <EntryUI.Page
        key={step}
        footer={
          <>
            {error ? <EntryUI.Notice message={error} /> : null}
            <EntryUI.Button
              kind="primary"
              busy={busy}
              title={last ? 'Finish setup' : 'Continue'}
              onPress={() => (last ? submit() : jump(step + 1))}
            />
          </>
        }
      >
        <View style={[EntryUI.styles.row, { justifyContent: 'space-between' }]}>
          {step > 0 ? (
            <EntryUI.Button
              title="Back"
              disabled={busy}
              onPress={() => jump(step - 1)}
            />
          ) : (
            <EntryUI.Label>Getting started</EntryUI.Label>
          )}
          <EntryUI.Button
            title="Skip setup"
            disabled={busy}
            onPress={() => submit(true)}
          />
        </View>
        <EntryUI.Intro
          title={prompts[step][0]}
          description={prompts[step][1]}
          step={step}
          total={sections.length}
        />
        {fields}
      </EntryUI.Page>
    )
  return (
    <Screen key={step}>
      <View style={{ gap: 12 }} key={step}>
        <Body>
          Preferences · Step {step + 1} of {sections.length}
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
        {fields}
        {error ? <Feedback kind="error" message={error} /> : null}
        <Action title="Save changes" busy={busy} onPress={() => submit()} />
        <Action title="Cancel" disabled={busy} onPress={close} />
      </View>
    </Screen>
  )
}
