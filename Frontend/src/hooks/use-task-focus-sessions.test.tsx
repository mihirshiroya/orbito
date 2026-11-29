// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useTaskFocusSessions, type TaskFocusSession } from "./use-task-focus-sessions"

const { state, getTaskFocusSessions } = vi.hoisted(() => ({
  state: {
    auth: { isAuthenticated: true, user: { id: "owner" } },
    tasks: {
      timer: {
        taskId: null as string | null,
        phase: "stopped",
        startedAt: null as number | null,
        now: 0,
      },
    },
  },
  getTaskFocusSessions: vi.fn<(taskId: string, signal: AbortSignal) => Promise<TaskFocusSession[]>>(),
}))

vi.mock("./redux", () => ({ useAppSelector: (select: (root: typeof state) => unknown) => select(state) }))
vi.mock("../store/slices/taskSlice", () => ({
  getTaskFocusSessions,
  selectTimer: (root: typeof state) => root.tasks.timer,
}))

const historicalSession: TaskFocusSession = {
  id: "historical",
  taskId: "first",
  startedAt: 1_583_020_000_000,
  endedAt: 1_583_020_060_000,
  committedSeconds: 60,
}

let client: QueryClient
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

beforeEach(() => {
  client = new QueryClient()
  state.auth.user.id = "owner"
  state.tasks.timer = { taskId: null, phase: "stopped", startedAt: null, now: 0 }
  getTaskFocusSessions.mockReset()
})

afterEach(() => {
  cleanup()
  client.clear()
})

describe("task focus sessions", () => {
  it("fetches only when open and refreshes on matching timer transitions", async () => {
    getTaskFocusSessions.mockResolvedValue([historicalSession])
    const { result, rerender } = renderHook(
      ({ open }) => useTaskFocusSessions("first", open),
      { wrapper: Wrapper, initialProps: { open: false } },
    )
    expect(getTaskFocusSessions).not.toHaveBeenCalled()

    rerender({ open: true })
    await waitFor(() => expect(result.current.data).toEqual([historicalSession]))
    expect(getTaskFocusSessions).toHaveBeenCalledTimes(1)

    state.tasks.timer.now += 1000
    rerender({ open: true })
    expect(getTaskFocusSessions).toHaveBeenCalledTimes(1)
    state.tasks.timer = { taskId: "unrelated", phase: "running", startedAt: 1000, now: 1000 }
    rerender({ open: true })
    expect(getTaskFocusSessions).toHaveBeenCalledTimes(1)

    state.tasks.timer.taskId = "first"
    rerender({ open: true })
    await waitFor(() => expect(getTaskFocusSessions).toHaveBeenCalledTimes(2))
    expect(result.current.data).toEqual([historicalSession])

    state.tasks.timer.phase = "paused"
    state.tasks.timer.startedAt = null
    rerender({ open: true })
    await waitFor(() => expect(getTaskFocusSessions).toHaveBeenCalledTimes(3))
  })

  it("clears rows on task or account changes and aborts superseded requests", async () => {
    let superseded: AbortSignal | undefined
    getTaskFocusSessions.mockResolvedValueOnce([historicalSession]).mockImplementationOnce((_taskId, signal) => {
      superseded = signal
      return new Promise(() => {})
    }).mockResolvedValue([])
    const { result, rerender } = renderHook(
      ({ taskId }) => useTaskFocusSessions(taskId, true),
      { wrapper: Wrapper, initialProps: { taskId: "first" } },
    )
    await waitFor(() => expect(result.current.data).toEqual([historicalSession]))

    rerender({ taskId: "second" })
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(superseded?.aborted).toBe(false))

    state.auth.user.id = "other"
    rerender({ taskId: "first" })
    expect(result.current.data).toBeUndefined()
    await waitFor(() => {
      expect(superseded?.aborted).toBe(true)
      expect(result.current.data).toEqual([])
      expect(client.getQueriesData({ queryKey: ["task-focus-sessions", "owner"] })).toHaveLength(0)
    })
  })

  it("reports errors and retries the same task on request", async () => {
    getTaskFocusSessions.mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValue([historicalSession])
    const { result } = renderHook(() => useTaskFocusSessions("first", true), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isError).toBe(true))
    await act(async () => { await result.current.refetch() })
    await waitFor(() => expect(result.current.data).toEqual([historicalSession]))
  })
})
