export type TimerState = {
  status: string
  taskId: string | null
  taskTitle: string
  dayVersion?: number
  dayActive?: boolean
  sessionId?: string
  committedSeconds?: number
  sessionStartedAt: number | null
  serverTime: number
}

export function checkAt(
  timer: TimerState,
  minutes: number,
  lastConfirmed: number,
) {
  if (timer.status !== 'running' || !timer.sessionStartedAt || !timer.taskId)
    return null
  const interval = [5, 10, 15, 30].includes(minutes) ? minutes : 15
  return (
    Math.max(
      lastConfirmed,
      timer.sessionStartedAt + 1000 * (timer.committedSeconds ?? 0),
    ) +
    interval * 60000
  )
}
