"use client"

import { useEffect } from "react"
import { useStore } from "react-redux"
import { timerStore } from "../desktop/timer-store"
import type { TasksRootState } from "../store/slices/taskSlice"
import { useVisibleRefresh } from '../hooks/use-visible-refresh'
import { useAppDispatch, useAppSelector } from "../store"
import { fetchTasks, useTaskTimerEngine } from "../store/slices/taskSlice.tsx"

/**
 * Runs the Redux timer engine (check-in transitions, timeouts,
 * auto-completion). Renders nothing — mount this ONCE near the app root,
 * inside your <Provider store={store}>. Do not call useTaskTimerEngine()
 * from any other component, or you'll get duplicate intervals.
 */
export default function TaskTimerEngine() {
  const dispatch = useAppDispatch()
  const ready = useAppSelector(state => state.auth.isAuthenticated &&
    state.tasks.status === 'succeeded' && !state.tasks.pendingIds.length)
  useVisibleRefresh(() => ready ? dispatch(fetchTasks()) : undefined)

  const store = useStore<TasksRootState>()
  const authenticated = useAppSelector(state => state.auth.isAuthenticated)
  useEffect(() => {
    if (!authenticated || typeof EventSource === "undefined") return
    // Share the desktop stream. Check each frame so a write in flight only
    // postpones reconciliation until the next heartbeat.
    const release = timerStore.retain()
    const unsubscribe = timerStore.subscribe(() => {
      const { state, connection } = timerStore.getSnapshot()
      const { tasks } = store.getState()
      if (!state || connection !== "open" || tasks.latestRead || tasks.pendingIds.length || tasks.status !== "succeeded") return
      const timer = tasks.timer
      const changed = state.status === "running"
        ? timer.taskId !== state.taskId || timer.sessionId !== state.sessionId ||
          timer.committedSeconds !== state.committedSeconds
        : timer.phase === "running"
      if (changed || (state.dayVersion !== undefined && state.dayVersion !== tasks.dayVersion)) {
        void dispatch(fetchTasks())
      }
    })
    return () => { unsubscribe(); release() }
  }, [authenticated, dispatch, store])

  useTaskTimerEngine()
  return null
}