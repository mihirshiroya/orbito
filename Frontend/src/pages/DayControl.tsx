import { useState } from 'react'
import { HabitReview, type DaySummary } from './HabitReview'
import { Sunrise, Sunset } from 'lucide-react'
import { Menu } from '@base-ui/react/menu'
import './day-control.css'
import api from '../api/config'
import { useAppDispatch, useAppSelector } from '../store'
import { fetchTasks, useTaskStore } from '../store/slices/taskSlice'
import { fetchOverview, fetchSessions, selectSessions } from '../store/slices/analyticsSlice'
import { AppDialog, AppDialogButton } from '../components/Ui/app-dialog'
import { toast } from '../lib/toast'

function duration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  return hours
    ? hours + 'h ' + minutes + 'm'
    : minutes
      ? minutes + 'm ' + (seconds % 60) + 's'
      : seconds + 's'
}

export function useDayControl() {
  const dispatch = useAppDispatch()
  const { dayActive, dayVersion, status, timer } = useTaskStore()
  const { selectedDate } = useAppSelector(selectSessions)
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState(false)
  const [summary, setSummary] = useState<DaySummary>()
  const label = dayActive ? 'End day' : 'Start day'
  const Icon = dayActive ? Sunset : Sunrise

  async function toggle() {
    setBusy(true)
    try {
      const path = dayActive ? 'end' : 'start'
      const response = await api.post(
        '/tasks/day/' + path,
        { expectedDayVersion: dayVersion, expectedSessionId: timer?.sessionId ?? "" },
        { params: { tz: new Date().getTimezoneOffset() } },
      )
      if (dayActive) {
        setReview(!!response.data.habits?.length)
        setSummary(response.data)
        dispatch(fetchOverview())
        dispatch(fetchSessions(selectedDate))
      }
      await dispatch(fetchTasks())
    } catch {
      toast.error('Could not change your day. Please try again.')
      dispatch(fetchTasks())
    } finally {
      setBusy(false)
    }
  }

  const daySwitch = (
    <Menu.CheckboxItem
      className="day-switch"
      checked={dayActive}
      onCheckedChange={toggle}
      closeOnClick={dayActive}
      disabled={busy || status !== 'succeeded'}
      title={dayActive ? 'End day and pause any running task' : 'Start day to enable focus timers'}
    >
      <Icon size={16} className="text-muted-foreground" />
      {label}
      <span aria-hidden="true" className="day-track" />
    </Menu.CheckboxItem>
  )

  const daySummary =
    summary && review ? (
      <HabitReview summary={summary} finish={() => setReview(false)} />
    ) : (
      summary && (
        <AppDialog
          open
          onClose={() => setSummary(undefined)}
          title="Today’s summary"
          description={
            summary.paused ? 'Day ended. “' + summary.paused + '” is now on hold.' : 'Your day has ended.'
          }
          footer={<AppDialogButton onClick={() => setSummary(undefined)}>Done</AppDialogButton>}
        >
          <div className="grid grid-cols-3 divide-x divide-border rounded-lg bg-surface-soft py-4 text-center">
            {[
              [duration(summary.seconds), 'Focus time'],
              [summary.sessions, 'Sessions'],
              [summary.completed.length, 'Completed'],
            ].map(([value, title]) => (
              <div key={title}>
                <strong className="block text-lg tabular-nums">{value}</strong>
                <span className="text-xs text-muted-foreground">{title}</span>
              </div>
            ))}
          </div>
          {summary.tasks.length > 0 && (
            <section className="mt-5">
              <h3 className="mb-2 font-semibold">Time by task</h3>
              {summary.tasks.map((task, i) => (
                <div key={i} className="flex justify-between gap-4 py-1 text-sm">
                  <span className="break-all">{task.title}</span>
                  <span className="shrink-0 tabular-nums">{duration(task.seconds)}</span>
                </div>
              ))}
            </section>
          )}
          {summary.completed.length > 0 && (
            <section className="mt-5">
              <h3 className="mb-2 font-semibold">Completed tasks</h3>
              {summary.completed.map((title, i) => (
                <p className="break-all py-1 text-sm" key={i}>
                  ✓ {title}
                </p>
              ))}
            </section>
          )}
          {!summary.sessions && !summary.completed.length && (
            <p className="mt-4 text-center text-sm text-muted-foreground">
              No sessions or completed tasks today.
            </p>
          )}
        </AppDialog>
      )
    )

  return { daySwitch, daySummary }
}
