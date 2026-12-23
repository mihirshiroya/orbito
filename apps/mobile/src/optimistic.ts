import type { Board, Task, Workspace, Note, NoteKind } from './api'

export type Patch<T, R = unknown> = (value: T, result?: R) => T
export const temporaryId = () => 'pending:' + Date.now()

export function newTask(
  workspaceId: string,
  title: string,
  minutes: number,
): Patch<Board, Task> {
  const now = Date.now()
  const draft: Task = {
    id: temporaryId(),
    workspaceId,
    title,
    description: '',
    priority: 'MEDIUM',
    status: 'TODO',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    deadlineDate: null,
    startDate: null,
    spentSeconds: 0,
    plannedDurationSeconds: minutes * 60,
  }
  return (board, result) => ({
    ...board,
    tasks: [...board.tasks, result ?? draft],
  })
}
export function newWorkspace(
  name: string,
  id = temporaryId(),
): Patch<Board, { data: { workspace: Workspace } }> {
  const draft = { id, name, description: null }
  return (board, result) => ({
    ...board,
    workspaces: [...board.workspaces, result?.data.workspace ?? draft],
  })
}
export function updateTask(
  id: string,
  changes: Partial<Task>,
): Patch<Board, Task> {
  return (board, result) => ({
    ...board,
    tasks: board.tasks.map((t) =>
      t.id === id ? { ...t, ...changes, ...result } : t,
    ),
  })
}
export function transition(
  id: string,
  action: 'start' | 'hold' | 'complete',
): Patch<Board, Task> {
  const now = Date.now()
  return (board, result) => {
    const active = board.activeSession
    const running = active?.taskId === id
    if (action === 'start' && active && !running) return board
    const task = board.tasks.find((t) => t.id === id)
    if (!task) return board
    const spentSeconds =
      task.spentSeconds +
      (running
        ? Math.max(
            0,
            Math.floor((now - active.startedAt) / 1000) -
              active.committedSeconds,
          )
        : 0)
    const status = {
      start: 'IN_PROGRESS',
      hold: 'ON_HOLD',
      complete: 'COMPLETED',
    }[action]
    const next = {
      ...task,
      status,
      spentSeconds,
      completedAt: action === 'complete' ? now : null,
      ...result,
    }
    return {
      ...board,
      tasks: [...board.tasks.filter((t) => t.id !== id), next],
      activeSession:
        action === 'start'
          ? (active ?? { taskId: id, startedAt: now, committedSeconds: 0 })
          : running
            ? null
            : active,
    }
  }
}
export function removeItem(id: string, workspace = false): Patch<Board> {
  return (board) => {
    const tasks = board.tasks.filter(
      (t) => (workspace ? t.workspaceId : t.id) !== id,
    )
    return {
      ...board,
      tasks,
      workspaces: workspace
        ? board.workspaces.filter((w) => w.id !== id)
        : board.workspaces,
      activeSession: tasks.some((t) => t.id === board.activeSession?.taskId)
        ? board.activeSession
        : null,
    }
  }
}
export function reorder(ids: string[]): Patch<Board> {
  return (board) => {
    const byId = new Map(board.tasks.map((t) => [t.id, t]))
    const selected = new Set(ids)
    if (!ids.every((id) => byId.has(id))) return board
    let i = 0
    return {
      ...board,
      tasks: board.tasks.map((t) =>
        selected.has(t.id) ? byId.get(ids[i++])! : t,
      ),
    }
  }
}
export function dayState(active: boolean): Patch<Board> {
  return (board) => {
    const id = board.activeSession?.taskId
    const next = !active && id ? transition(id, 'hold')(board) : board
    return { ...next, dayActive: active }
  }
}

// A cached GET may lag behind a committed write. Retain only affected rows
// until reads catch up, allowing newer changes from another device through.
export function boardFence(before: Board, after: Board) {
  const old = new Map(before.tasks.map((t) => [t.id, t]))
  const tasks = after.tasks.filter((t) => old.get(t.id) !== t)
  const previousSpaces = new Set(before.workspaces)
  const spaces = after.workspaces.filter((w) => !previousSpaces.has(w))
  const remaining = new Set(after.tasks.map((t) => t.id))
  const removed = before.tasks
    .filter((t) => !remaining.has(t.id))
    .map((t) => t.id)
  const workspaceIds = new Set(after.workspaces.map((w) => w.id))
  const deleted = before.workspaces
    .filter((w) => !workspaceIds.has(w.id))
    .map((w) => w.id)
  const { activeSession, dayActive } = after
  const oldActive = before.activeSession?.taskId
  const sessionChanged = oldActive !== activeSession?.taskId
  const dayChanged = before.dayActive !== dayActive
  const order =
    !tasks.length &&
    after.tasks.some((t, i) => before.tasks[i] !== t) &&
    !removed.length
      ? after.tasks.map((t) => t.id)
      : null
  return (incoming: Board) => {
    const rows = new Map(incoming.tasks.map((t) => [t.id, t]))
    const stale = tasks.filter((t) => {
      const row = rows.get(t.id)
      return (
        !row ||
        row.updatedAt < t.updatedAt ||
        (row.updatedAt === t.updatedAt && row.status !== t.status)
      )
    })
    const missing = spaces.filter(
      (w) =>
        !incoming.workspaces.some(
          (n) =>
            n.id === w.id &&
            n.name === w.name &&
            n.description === w.description,
        ),
    )
    const wrongOrder =
      order &&
      order.length === incoming.tasks.length &&
      order.some((id, i) => incoming.tasks[i].id !== id)
    const wrongDay = dayChanged && incoming.dayActive !== dayActive
    const changedTask = tasks.find(
      (t) => t.id === (activeSession?.taskId ?? oldActive),
    )
    const newer =
      changedTask &&
      (rows.get(changedTask.id)?.updatedAt ?? 0) > changedTask.updatedAt
    const wrongSession =
      !newer &&
      sessionChanged &&
      incoming.activeSession?.taskId !== activeSession?.taskId &&
      (incoming.activeSession?.taskId === oldActive ||
        (!incoming.activeSession && stale.length > 0))
    if (
      !stale.length &&
      !missing.length &&
      !wrongOrder &&
      !wrongDay &&
      !wrongSession &&
      !removed.some((id) => rows.has(id)) &&
      !incoming.workspaces.some((w) => deleted.includes(w.id))
    )
      return incoming
    for (const id of removed) rows.delete(id)
    for (const t of stale) rows.set(t.id, t)
    const next = {
      ...incoming,
      tasks: [...rows.values()],
      workspaces: [
        ...incoming.workspaces.filter(
          (w) => !deleted.includes(w.id) && !missing.some((m) => m.id === w.id),
        ),
        ...missing,
      ],
      dayActive: wrongDay ? dayActive : incoming.dayActive,
      activeSession: wrongSession ? activeSession : incoming.activeSession,
    }
    return wrongOrder ? reorder(order)(next) : next
  }
}

export function editNote(
  kind: NoteKind,
  id: string,
  value?: string,
): Patch<Note> {
  return (note) => {
    const remove = (type: NoteKind, row: { id: string }) =>
      type === kind && row.id === id && value === undefined
    const title = (type: NoteKind, row: { id: string; title: string }) =>
      type === kind && row.id === id ? (value ?? row.title) : row.title
    return {
      ...note,
      folder: { ...note.folder, title: title('folder', note.folder) },
      doc: {
        ...note.doc,
        topics: note.doc.topics
          .filter((t) => !remove('topics', t))
          .map((t) => ({
            ...t,
            title: title('topics', t),
            subtopics: t.subtopics
              .filter((s) => !remove('subtopics', s))
              .map((s) => ({
                ...s,
                title: title('subtopics', s),
                content: s.content
                  .filter((b) => !remove('content', b))
                  .map((b) =>
                    kind === 'content' && b.id === id
                      ? { ...b, content: value ?? b.content }
                      : b,
                  ),
              })),
          })),
      },
    }
  }
}
