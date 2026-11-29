import { useQuery } from "@tanstack/react-query"
import { useAppSelector } from "./redux"
import { getTaskFocusSessions, selectTimer } from "../store/slices/taskSlice"

export type { TaskFocusSession } from "../store/slices/taskSlice"

export function useTaskFocusSessions(taskId: string | null | undefined, open: boolean) {
  const userId = useAppSelector((state) => state.auth.isAuthenticated ? state.auth.user?.id : undefined)
  const timerPhase = useAppSelector((state) => {
    const timer = selectTimer(state)
    return timer.taskId === taskId ? timer.phase : null
  })
  const timerStartedAt = useAppSelector((state) => {
    const timer = selectTimer(state)
    return timer.taskId === taskId ? timer.startedAt : null
  })

  return useQuery({
    // Key the history to the ongoing session, excluding its per-second clock.
    queryKey: ["task-focus-sessions", userId, taskId, timerPhase, timerStartedAt],
    enabled: open && !!userId && !!taskId,
    queryFn: ({ signal }) => {
      if (!userId || !taskId) throw new Error("No task available")
      return getTaskFocusSessions(taskId, signal)
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    placeholderData: (previous, previousQuery) => {
      const key = previousQuery?.queryKey
      return key?.[1] === userId && key?.[2] === taskId ? previous : undefined
    },
  })
}
