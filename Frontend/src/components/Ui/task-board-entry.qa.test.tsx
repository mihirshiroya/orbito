// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { KanbanBoard } from "./kanban-board"
import type { Task } from "../../store/slices/taskSlice"

const store = vi.hoisted(() => ({
  tasks: [] as Task[],
  workspaces: [],
  timer: { taskId: null, phase: "stopped", accumulatedSeconds: 0, startedAt: null },
  moveTask: vi.fn(),
  deleteTask: vi.fn(),
}))

vi.mock("../../store/slices/taskSlice", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../store/slices/taskSlice")>(),
  useTaskStore: () => store,
}))
vi.mock("./task-detail-sheet", () => ({
  TaskDetailSheet: ({ task, open, onEdit }: {
    task: Task | null
    open: boolean
    onEdit?: (task: Task) => void
  }) => open && task ? (
    <section role="dialog" aria-label="Task details">
      <h2>{task.title}</h2>
      {onEdit && <button onClick={() => onEdit(task)}>Edit from details</button>}
    </section>
  ) : null,
}))
vi.mock("./task-modal", () => ({
  TaskModal: ({ task }: { task: Task | null }) => (
    <section role="dialog" aria-label="Task editor">{task?.title}</section>
  ),
}))
vi.mock("./pixel-shape", () => ({ PixelShape: () => null }))
vi.mock("../../lib/svg-theme", () => ({ ThemedSvg: () => null }))

afterEach(cleanup)

function stubTask(status: Task["status"]): Task {
  return {
    id: "task-1",
    workspaceId: "workspace-1",
    title: "Unscheduled idea",
    description: "",
    status,
    priority: "MEDIUM",
    position: 0,
    startDate: null,
    deadlineDate: null,
    plannedDurationSeconds: 1800,
    actualDurationSeconds: 0,
    startedAt: null,
    completedAt: status === "COMPLETED" ? Date.now() : null,
    createdAt: Date.now(),
  }
}

function openDetails() {
  fireEvent.click(screen.getByRole("button", { name: "Task actions for Unscheduled idea" }))
  fireEvent.click(screen.getByRole("menuitem", { name: "View details" }))
}

describe("Kanban task details entry", () => {
  it("opens the unscheduled task, reflects its latest state, and transfers to its editor", () => {
    store.tasks = [stubTask("TODO")]
    const { rerender } = render(<KanbanBoard />)
    openDetails()
    expect(screen.getByRole("dialog", { name: "Task details" }).textContent).toContain("Unscheduled idea")
    store.tasks = [{ ...store.tasks[0], title: "Renamed idea" }]
    rerender(<KanbanBoard />)
    expect(screen.getByRole("dialog", { name: "Task details" }).textContent).toContain("Renamed idea")
    fireEvent.click(screen.getByRole("button", { name: "Edit from details" }))
    expect(screen.queryByRole("dialog", { name: "Task details" })).toBeNull()
    expect(screen.getByRole("dialog", { name: "Task editor" }).textContent).toContain("Renamed idea")
  })

  it("lets completed tasks show details without enabling the locked editor", () => {
    store.tasks = [stubTask("COMPLETED")]
    render(<KanbanBoard />)
    openDetails()
    expect(screen.getByRole("dialog", { name: "Task details" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Edit from details" })).toBeNull()
  })
})

it("shows fractional time progress on a task card and replays its segments on hover", () => {
  store.tasks = [{ ...stubTask("TODO"), actualDurationSeconds: 630 }]
  render(<KanbanBoard />)

  const bar = screen.getByRole("progressbar", { name: "Planned time used for Unscheduled idea" })
  const getFills = () => Array.from(bar.querySelectorAll<HTMLElement>(".app-segmented-progress-fill"))
  const initial = getFills()

  expect(bar.getAttribute("aria-valuenow")).toBe("35")
  expect(initial.map((fill) => fill.style.inlineSize)).toEqual([
    "100%", "100%", "100%", "50%", "0%", "0%", "0%", "0%", "0%", "0%",
  ])

  const card = screen.getByRole("button", { name: "Task actions for Unscheduled idea" }).closest("article")!
  fireEvent.mouseEnter(card)
  const afterCardHover = getFills()
  expect(afterCardHover[0]).not.toBe(initial[0])

  fireEvent.mouseEnter(bar)
  expect(getFills()[0]).not.toBe(afterCardHover[0])
})
