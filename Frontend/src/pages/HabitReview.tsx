import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import api from '../api/config'
import { AppDialog, AppDialogButton } from '../components/Ui/app-dialog'

const groups = { habits: 'Existing habits', build: 'Habits to develop', reduce: 'Habits to reduce' }
type Habit = { id: string; name: string; group: keyof typeof groups; checked: boolean; count: number }
export type DaySummary = {
  day: string
  habits?: Habit[]
  seconds: number
  sessions: number
  paused?: string
  completed: string[]
  tasks: { title: string; seconds: number }[]
}

export function HabitReview({ summary, finish }: { summary: DaySummary; finish: () => void }) {
  const cache = useQueryClient()
  const [checked, setChecked] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  async function save() {
    if (!checked.length) return finish()
    setSaving(true)
    try {
      await api.post('/tasks/day/habits', { day: summary.day, checked })
      void cache.invalidateQueries({ queryKey: ['preferences'] })
      finish()
    } catch {
      setError(true)
      setSaving(false)
    }
  }
  return (
    <AppDialog
      open
      title="Daily habit check-in"
      onClose={finish}
      dismissible={!saving}
      description="Check what you accomplished today. Each date counts once."
      footer={
        <>
          <AppDialogButton variant="secondary" disabled={saving} onClick={finish}>
            Skip
          </AppDialogButton>
          <AppDialogButton disabled={saving} onClick={save}>
            {saving ? 'Saving…' : 'Continue to summary'}
          </AppDialogButton>
        </>
      }
    >
      {Object.entries(groups).map(([key, title]) => {
        const items = summary.habits?.filter((h) => h.group === key)
        if (!items?.length) return null
        return (
          <section key={key} className="mb-4">
            <h3 className="text-sm font-semibold">{title}</h3>
            {key !== 'habits' && (
              <p className="text-xs text-muted-foreground">
                {key === 'build'
                  ? 'After 21 straight days, these become existing habits.'
                  : 'Check days you met your reduction goal. After 21 straight days, the habit leaves this list.'}
              </p>
            )}
            {items.map((h) => {
              const selected = checked.includes(h.id)
              const count = h.count + Number(selected)
              return (
                <label key={h.id} className="flex items-center gap-3 py-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-teal-600"
                    checked={h.checked || selected}
                    disabled={h.checked || saving}
                    onChange={() =>
                      setChecked((current) =>
                        selected ? current.filter((id) => id !== h.id) : [...current, h.id],
                      )
                    }
                  />
                  <span className="flex-1 break-all">{h.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {count}
                    {key !== 'habits' && ' / 21'} {count === 1 && key === 'habits' ? 'day' : 'days'}
                  </span>
                </label>
              )
            })}
          </section>
        )
      })}
      {error && <p role="alert">Could not save your check-in. Please try again.</p>}
    </AppDialog>
  )
}
