"use client"

import { useEffect, useRef, useState } from "react"
import { TimerLink } from "../../../packages/timer/link"
import { API_BASE_URL } from "../lib/api-origin"
import { pauseWrites, watchConnection, writesPaused } from "../lib/write-gate"
import { refreshSession } from "../api/session"
import { useStore } from "react-redux"
import { timerStore } from "../desktop/timer-store"
import type { TasksRootState } from "../store/slices/taskSlice"
import { useVisibleRefresh } from '../hooks/use-visible-refresh'
import { useAppDispatch, useAppSelector } from "../store"
import { fetchTasks, useTaskTimerEngine } from "../store/slices/taskSlice.tsx"

/**
 * Runs the Redux timer engine (check-in transitions, timeouts,
 * auto-completion) and pauses interactions during recovery. Mount this ONCE near the app root,
 * inside your <Provider store={store}>. Do not call useTaskTimerEngine()
 * from any other component, or you'll get duplicate intervals.
 */
export default function TaskTimerEngine() {
  const dispatch = useAppDispatch()
  const [blocked, setBlocked] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (blocked) dialog.current?.showModal()
    else dialog.current?.close()
  }, [blocked])
  const ready = useAppSelector(state => state.auth.isAuthenticated &&
    state.tasks.status === 'succeeded' && !state.tasks.pendingIds.length)
  useVisibleRefresh(() => ready && !writesPaused() ? dispatch(fetchTasks()) : undefined)

  const store = useStore<TasksRootState>()
  const authenticated = useAppSelector(state => state.auth.isAuthenticated)
  useEffect(() => {
    if (!authenticated || typeof EventSource === "undefined") return
    // Share the desktop stream. Check each frame so a write in flight only
    // postpones reconciliation until the next heartbeat.
    const link = new TimerLink(async () => {
      const { tasks } = store.getState()
      if (tasks.pendingIds.length || tasks.latestRead) return false
      const result = await dispatch(fetchTasks())
      return fetchTasks.fulfilled.match(result) && !store.getState().tasks.latestRead
    }, async expectedSessionId => {
      const send = () => fetch(`${API_BASE_URL}/timer/heartbeat`, {
        method: "POST", credentials: "include", signal: AbortSignal.timeout(12000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedSessionId }),
      })
      let response = await send()
      if (response.status === 401 && (await refreshSession()).ok) response = await send()
      if (!response.ok) throw new Error("Heartbeat rejected")
    }, value => {
      pauseWrites(value)
      setBlocked(value)
    })
    const lost = () => link.disconnect()
    watchConnection(lost)
    window.addEventListener("offline", lost)
    window.addEventListener("online", timerStore.reconnect)
    if (!navigator.onLine) lost()
    const watchdog = window.setInterval(() => {
      if (link.stalled() && navigator.onLine) timerStore.reconnect()
    }, 5000)
    const release = timerStore.retain()
    const unsubscribe = timerStore.subscribe(() => {
      const { state, connection } = timerStore.getSnapshot()
      if (connection === "unavailable") lost()
      if (!state || connection !== "open" || !navigator.onLine) return
      void link.frame(state.status === "running" ? state.sessionId ?? "" : "")
      if (writesPaused()) return
      const { tasks } = store.getState()
      if (tasks.latestRead || tasks.pendingIds.length || tasks.status !== "succeeded") return
      const timer = tasks.timer
      const changed = state.status === "running"
        ? timer.taskId !== state.taskId || timer.sessionId !== state.sessionId ||
          timer.committedSeconds !== state.committedSeconds
        : timer.phase === "running"
      if (changed || (state.dayVersion !== undefined && state.dayVersion !== tasks.dayVersion)) {
        void dispatch(fetchTasks())
      }
    })
    return () => {
      unsubscribe()
      release()
      link.dispose()
      watchConnection()
      setBlocked(false)
      window.clearInterval(watchdog)
      window.removeEventListener("offline", lost)
      window.removeEventListener("online", timerStore.reconnect)
    }
  }, [authenticated, dispatch, store])

  useTaskTimerEngine()
  return blocked ? (
    <dialog ref={dialog} onCancel={event => event.preventDefault()}
      className="m-auto rounded-2xl bg-neutral-900 px-8 py-6 text-center text-white backdrop:bg-black/65">
      <p className="font-medium">Sync paused</p>
      <p className="mt-2 text-sm text-neutral-300" role="status">Checking for updates…</p>
    </dialog>
  ) : null
}