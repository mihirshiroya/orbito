import { Check } from 'lucide-react-native'
import { PickerField } from './picker-field'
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
              borderRadius: 24,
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
  const c = EntryUI.useEntryColors()
  const reminders = label === 'Task check-in interval'
  return (
    <View style={{ gap: 10 }}>
      {!!label && (
        <Text
          style={{ fontFamily: 'EntryDisplay', fontSize: 18, color: c.ink }}
        >
          {reminders ? 'Task reminders' : label}
        </Text>
      )}
      {reminders && (
        <Text style={[EntryUI.styles.text, { color: c.muted }]}>
          Check in while a task is running.
        </Text>
      )}
      <View style={EntryUI.styles.wrap}>
        {items.map((item) => (
          <EntryUI.Chip
            key={item}
            name={item || 'No preference'}
            caption={reminders ? item + ' min' : undefined}
            checked={item === value}
            onPress={() => change(item)}
          />
        ))}
      </View>
    </View>
  )
}
export function Editor({
  setup = false,
  initialStep = 0,
  onClose,
}: {
  setup?: boolean
  initialStep?: number
  onClose?: () => void
}) {
  const { account, save, load } = useSession()
  const [baseline] = useState(account?.preferences)
  const [draft, setDraft] = useState<Values>({})
  const colors = EntryUI.useEntryColors()
  const [skillTab, selectSkill] = useState(0)
  const [step, jump] = useState(initialStep)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!account || !baseline) return null
  const preferences = baseline
  const values = { ...preferences.fields, ...draft }
  const current = sections[step]
  const last = step === sections.length - 1
  function close() {
    if (onClose) return onClose()
    router.canGoBack() ? router.back() : router.replace('/profile')
  }
  async function submit(skip = false) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await save(skip ? {} : clean(draft), setup, baseline)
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
    if (setup && field === 'occupation')
      return (
        <EntryUI.SelectionSheet
          key={field}
          label={label}
          summary={value || 'Select occupation'}
        >
          <SetupChoices
            items={occupations}
            label=""
            value={value}
            change={set}
          />
          <EntryUI.Input
            label="Occupation or custom role"
            value={value}
            onChangeText={set}
          />
        </EntryUI.SelectionSheet>
      )
    if (setup && field === 'interests') {
      const chosen = entries(values, field)
      const custom = chosen.filter((item) => !interests.includes(item.name))
      const selected = chosen.map((item) => item.name).filter(Boolean)
      return (
        <EntryUI.SelectionSheet
          key={field}
          label={label}
          selected={selected}
          summary={
            selected.length ? selected.length + ' selected' : 'Select interests'
          }
        >
          <View style={EntryUI.styles.wrap}>
            {interests.map((name) => {
              const checked = selected.includes(name)
              return (
                <EntryUI.Chip
                  key={name}
                  name={name}
                  multiple
                  checked={checked}
                  onPress={() =>
                    set(
                      checked
                        ? chosen.filter((it) => it.name !== name)
                        : [...chosen, { name }],
                    )
                  }
                />
              )
            })}
          </View>
          {custom.map((item, i) => (
            <View key={i}>
              <EntryUI.Input
                label={'Other interest ' + (i + 1)}
                value={item.name}
                onChangeText={(name) =>
                  set(chosen.map((it) => (it === item ? { ...it, name } : it)))
                }
              />
              <EntryUI.Button
                title="Remove"
                onPress={() => set(chosen.filter((it) => it !== item))}
              />
            </View>
          ))}
          <EntryUI.Button
            title="Add to Areas of interest"
            caption="Add interest"
            disabled={chosen.length >= 100}
            onPress={() => set([...chosen, { name: '' }])}
          />
        </EntryUI.SelectionSheet>
      )
    }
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
          <Body>
            {setup
              ? label
                  .split(' ')
                  .slice(1)
                  .join(' ')
                  .replace(/^./, (x) => x.toUpperCase())
              : label}
          </Body>
          <View style={setup ? EntryUI.styles.row : { gap: 12 }}>
            {['Start', 'End'].map((side, i) => (
              <View key={side} style={setup ? { flex: 1 } : undefined}>
                <PickerField
                  entry={setup ? colors : undefined}
                  mode="time"
                  label={side}
                  context={label}
                  value={range[i] || ''}
                  onChange={(v) => {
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
    if (step === 2)
      return (
        <PickerField
          entry={setup ? colors : undefined}
          key={field}
          mode="time"
          label={
            setup ? (field.endsWith('Wake') ? 'Wake-up' : 'Bedtime') : label
          }
          value={value}
          onChange={set}
        />
      )
    if (field === 'name')
      return (
        <Field
          key={field}
          label={label}
          value={value}
          maxLength={1500}
          onChangeText={set}
        />
      )
    const rows = entries(values, field)
    return (
      <Card key={field}>
        {setup ? (
          <Text
            style={{
              fontFamily: 'EntryDisplay',
              fontSize: 18,
              color: colors.ink,
            }}
          >
            {label}
          </Text>
        ) : (
          <Body>{label}</Body>
        )}
        {field === 'interests' && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {interests.map((name) => {
              const checked = rows.some((item) => item.name === name)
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
              {setup ? (
                <View style={[EntryUI.styles.row, { gap: 6 }]}>
                  {step === 1 && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        item.completed ? 'Reopen goal' : 'Mark complete'
                      }
                      accessibilityState={{ selected: !!item.completed }}
                      onPress={() => patch({ completed: !item.completed })}
                      style={{
                        width: 36,
                        height: 48,
                        justifyContent: 'center',
                        alignItems: 'center',
                      }}
                    >
                      <View
                        style={{
                          borderWidth: 2,
                          borderRadius: 13,
                          width: 26,
                          height: 26,
                          borderColor: item.completed
                            ? colors.accent
                            : colors.muted,
                          backgroundColor: item.completed
                            ? colors.accent
                            : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {item.completed && (
                          <Check size={18} color={colors.on} />
                        )}
                      </View>
                    </Pressable>
                  )}
                  <View style={{ flex: 1 }}>
                    <EntryUI.Input
                      hideLabel
                      label={label + ' ' + (i + 1)}
                      placeholder={hint}
                      maxLength={1500}
                      value={item.name}
                      onChangeText={(name) => patch({ name })}
                    />
                  </View>
                  <EntryUI.Button
                    title="Remove"
                    onPress={() => set(rows.filter((_, j) => j !== i))}
                  />
                </View>
              ) : (
                <Field
                  label={label + ' ' + (i + 1)}
                  placeholder={hint}
                  maxLength={1500}
                  value={item.name}
                  onChangeText={(name) => patch({ name })}
                />
              )}
              {step === 1 && (
                <>
                  <PickerField
                    entry={setup ? colors : undefined}
                    mode="date"
                    label="Target date"
                    value={item.date || ''}
                    onChange={(date) => patch({ date })}
                  />
                  {!setup && (
                    <Action
                      title={item.completed ? 'Reopen goal' : 'Mark complete'}
                      onPress={() => patch({ completed: !item.completed })}
                    />
                  )}
                </>
              )}
              {streak !== undefined &&
                preferences.fields[field] === values[field] && (
                  <Body>{streak} day streak</Body>
                )}
              {step === 4 && (
                <>
                  <Progress
                    solid={setup ? colors.accent : undefined}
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
                      if (changes) {
                        setDraft((old) => ({ ...old, ...changes }))
                        if (setup)
                          selectSkill(
                            skillColumns.findIndex((col) => col[0] === target),
                          )
                      } else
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
              {!setup && (
                <Action
                  title="Remove"
                  onPress={() => set(rows.filter((_, j) => j !== i))}
                />
              )}
            </View>
          )
        })}
        {setup ? (
          <EntryUI.Button
            title={'Add to ' + label}
            caption={
              'Add ' +
              (step === 1
                ? 'goal'
                : field === 'commitments'
                  ? 'commitment'
                  : step === 3
                    ? 'habit'
                    : field === 'courses'
                      ? 'course'
                      : 'skill')
            }
            kind="link"
            disabled={rows.length >= 100}
            onPress={() => set([...rows, { name: '' }])}
          />
        ) : (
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
        header={
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 20,
              gap: 20,
            }}
          >
            <View
              style={[
                EntryUI.styles.row,
                { height: 48, justifyContent: 'space-between' },
              ]}
            >
              {step > 0 ? (
                <EntryUI.Button
                  title="Back"
                  disabled={busy}
                  onPress={() => jump(step - 1)}
                />
              ) : (
                <EntryUI.Logo color={colors.accent} />
              )}
              <EntryUI.Button
                title="Skip setup"
                disabled={busy}
                onPress={() => submit(true)}
              />
            </View>
            <EntryUI.Intro
              title={current.title}
              step={step}
              total={sections.length}
            />
          </View>
        }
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
        {step === 2 ? (
          ['Weekdays', 'Weekends'].map((day, i) => (
            <View key={day} style={{ gap: 16 }}>
              <Text
                style={{
                  fontFamily: 'EntryDisplay',
                  fontSize: 18,
                  color: colors.ink,
                }}
              >
                {day}
              </Text>
              <View style={[EntryUI.styles.row, { alignItems: 'flex-start' }]}>
                {fields.slice(i * 4, i * 4 + 2).map((f, j) => (
                  <View key={j} style={{ flex: 1 }}>
                    {f}
                  </View>
                ))}
              </View>
              {fields.slice(i * 4 + 2, i * 4 + 4)}
            </View>
          ))
        ) : step === 4 ? (
          <>
            <Text style={[EntryUI.styles.text, { color: colors.muted }]}>
              Move skills between lists at any time. Resources and progress
              travel with each skill.
            </Text>
            <ScrollView
              horizontal
              style={{ flexGrow: 0 }}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, alignItems: 'center' }}
            >
              {skillColumns.map(([key, label], i) => (
                <EntryUI.Chip
                  key={key}
                  name={label + ' list'}
                  caption={
                    ['To acquire', 'Courses', 'Skills'][i] +
                    ' ' +
                    entries(values, key).length
                  }
                  checked={skillTab === i}
                  onPress={() => selectSkill(i)}
                />
              ))}
            </ScrollView>
            {fields[skillTab]}
            {fields[3]}
          </>
        ) : (
          fields
        )}
      </EntryUI.Page>
    )
  return (
    <Screen title={current.title} back={close} key={step}>
      <View style={{ gap: 12 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: 6 }}
        >
          {sections.map((section, i) => (
            <Pressable
              key={section.title}
              accessibilityRole="tab"
              accessibilityState={{ selected: i === step }}
              onPress={() => jump(i)}
              style={{
                borderRadius: 24,
                paddingHorizontal: 14,
                paddingVertical: 10,
                backgroundColor: i === step ? colors.ink : colors.card,
              }}
            >
              <Text
                style={{
                  color: i === step ? colors.bg : colors.ink,
                  fontFamily: 'InterMedium',
                }}
              >
                {section.title}
              </Text>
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
