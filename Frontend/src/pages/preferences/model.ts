export type Entry = {
  name: string
  date?: string
  completed?: boolean
  resources?: string[]
  progress?: number
}
export type Values = Record<string, string | Entry[]>
export type Update = (changes: Values) => void
type Field = [string, string, string?]
type Section = { title: string; fields: Field[] }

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
    fields: [
      ['name', 'Preferred name'],
      ['occupation', 'Occupation'],
      ['interests', 'Areas of interest'],
    ],
  },
  {
    title: 'Goals and ambitions',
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
    fields: [...routine('weekday', 'Weekday'), ...routine('weekend', 'Weekend')],
  },
  {
    title: 'Habits and behaviours',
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
    fields: [
      ['acquire', 'Skills to acquire', 'Public speaking'],
      ['courses', 'Current courses', 'Introduction to statistics'],
      ['skills', 'Current skills', 'Writing'],
      ['resources', 'Previous learning resources'],
    ],
  },
  {
    title: 'AI companion preferences',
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

export type Streaks = Record<string, number[]>
export const skillColumns = sections[4].fields.filter(([key]) => key !== 'resources')
export function skillProgress(item: Entry, field: string) {
  return item.progress ?? (field === 'skills' ? 100 : 0)
}

// Only the explicit "Mark complete" action changes progress during a move.
export function moveSkill(
  values: Values,
  from: string,
  index: number,
  to: string,
  position?: number,
  complete = false,
): Values | null {
  const source = [...entries(values, from)]
  const [skill] = source.splice(index, 1)
  if (!skill?.name.trim()) return null
  if (from === to) {
    if (position === index) return null
    source.splice(position ?? source.length, 0, skill)
    return { [from]: source }
  }
  const target = entries(values, to).filter((item) => item.name || item.resources?.length)
  if (target.length >= 100) return null
  target.splice(position ?? target.length, 0, {
    ...skill,
    progress: complete ? 100 : skillProgress(skill, from),
  })
  return { [from]: source, [to]: target }
}
