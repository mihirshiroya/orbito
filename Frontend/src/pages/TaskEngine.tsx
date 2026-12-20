"use client"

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

  useTaskTimerEngine()
  return null
}