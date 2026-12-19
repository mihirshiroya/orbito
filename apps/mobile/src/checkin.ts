export type TimerState = {
  status: string
  taskId: string | null
  taskTitle: string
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
  return Math.max(lastConfirmed, timer.sessionStartedAt) + interval * 60000
}
