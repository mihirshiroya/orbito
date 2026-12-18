export type Entry = { name: string; date?: string; resources?: string[] }
export type Values = Record<string, string | Entry[]>
export type Update = (changes: Values) => void
type Field = [string, string, string?]
type Section = { title: string; tip: string; fields: Field[] }

function routine(day: string, label: string): Field[] {
  return [
    ['Wake', 'wake-up'],
    ['Sleep', 'bedtime'],
    ['Work', 'work hours'],
    ['Study', 'study hours'],
  ].map(([key, text]) => [day + key, label + ' ' + text])
}

export const sections: Section[] = [
  {
    title: 'Personal identity',
    tip: 'What do you like to be called? A nickname is fine.',
    fields: [
      ['name', 'Preferred name'],
      ['occupation', 'Occupation'],
      ['interests', 'Areas of interest'],
    ],
  },
  {
    title: 'Goals and ambitions',
    tip: 'Give each goal its own target date or group goals by area.',
    fields: [
      ['shortGoal', 'Short-term goals', 'Finish a book'],
      ['longGoal', 'Long-term goals', 'Publish a book'],
      ['career', 'Career goals', 'Lead a project'],
      ['financial', 'Financial goals', 'Build a savings fund'],
      ['learning', 'Learning goals', 'Learn Spanish'],
      ['personal', 'Personal goals', 'Run a 5K'],
    ],
  },
  {
    title: 'Daily routine',
    tip: 'Set your usual hours for weekdays and weekends.',
    fields: [...routine('weekday', 'Weekday'), ...routine('weekend', 'Weekend')],
  },
  {
    title: 'Habits and behaviours',
    tip: 'Small changes count. What would you like to do more often?',
    fields: [
      ['habits', 'Existing habits', 'Morning walk'],
      ['build', 'Habits to develop', 'Read before bed'],
      ['reduce', 'Habits to reduce', 'Late-night scrolling'],
      ['commitments', 'Daily commitments', 'School pickup'],
      ['reminderMinutes', 'Task check-in interval'],
    ],
  },
  {
    title: 'Skills and knowledge',
    tip: 'Start a course when you’re ready. Your resources move with the skill.',
    fields: [
      ['acquire', 'Skills to acquire', 'Public speaking'],
      ['courses', 'Current courses', 'Introduction to statistics'],
      ['skills', 'Current skills', 'Writing'],
      ['resources', 'Previous learning resources'],
    ],
  },
  {
    title: 'AI companion preferences',
    tip: 'Choose how you want your companion to support you.',
    fields: [
      ['personality', 'Personality'],
      ['assistance', 'Assistance'],
      ['reminders', 'Reminder frequency'],
    ],
  },
]

export function entries(values: Values, key: string): Entry[] {
  const value = values[key]
  if (Array.isArray(value)) return value
  if (!value) return []
  const date = values[key === 'shortGoal' ? 'shortDate' : 'longDate']
  if (key === 'shortGoal' || key === 'longGoal') return [{ name: value, date: String(date || '') }]
  return value
    .split(key === 'interests' ? /[,\n]/ : /\n/)
    .map((name) => ({ name: name.trim() }))
    .filter((item) => item.name)
}

export function summary(values: Values, key: string) {
  if (key === 'reminderMinutes') return values[key] ? values[key] + ' minutes' : ''
  return entries(values, key)
    .map((item) => [item.name, item.date, ...(item.resources ?? [])].filter(Boolean).join(' · '))
    .join('\n')
}

// Blank rows exist only while editing.
export function clean(values: Values): Values {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      typeof value === 'string'
        ? value.trim()
        : value
            .filter((item) => item.name.trim())
            .map((item) => ({
              ...item,
              name: item.name.trim(),
              ...(item.resources && { resources: item.resources.map((r) => r.trim()).filter(Boolean) }),
            })),
    ]),
  )
}
