import type {
  Values,
  Streaks,
} from '../../../Frontend/src/pages/preferences/model'

type Report = {
  stats: {
    totalCompleted: number
    longestSessionSeconds: number
    currentStreak: number
    longestStreak: number
  }
  monthly: {
    totalCompleted: number
    avgTasksPerDay: number
    days: { date: string; completed: number; focusMinutes: number }[]
  }
  focusMonth: {
    totalMinutes: number
    prevTotalMinutes: number
    avgMinutesPerDay: number
  }
  focus30: { totalMinutes: number; prevTotalMinutes: number }
  heatmap: { date: string; minutes: number; completed: number; value: number }[]
  projects: {
    id: string
    name: string
    done: number
    total: number
    status: string
  }[]
  achievements: {
    id: string
    title: string
    unlocked: boolean
    progress: number
    requiredHours: number
  }[]
  totalFocusHours: number
}
export type NoteKind = 'folder' | 'topics' | 'subtopics' | 'content'
function notePath(kind: NoteKind, id: string) {
  return (
    '/api/notes/' +
    (kind === 'folder' ? '' : kind + '/') +
    encodeURIComponent(id)
  )
}
type Named = { id: string; title: string }
export type Folder = Named & { items: number; updatedAt: number }
type Block = {
  id: string
  content: string
  type: string
  language?: string
  title?: string
}
type Section = Named & { content: Block[] }
type Topic = Named & { subtopics: Section[] }
export type Note = { folder: Folder; doc: { topics: Topic[] } }
export type Workspace = { id: string; name: string; description: string | null }
export type Task = {
  createdAt: number
  completedAt: number | null
  description: string
  priority: string
  updatedAt: number
  id: string
  title: string
  workspaceId: string
  status: string
  spentSeconds: number
  plannedDurationSeconds: number
  startDate: number | null
  deadlineDate: number | null
}
export type Board = {
  tasks: Task[]
  workspaces: Workspace[]
  dayVersion?: number
  dayActive: boolean
  activeSession: {
    id?: string
    taskId: string
    startedAt: number
    committedSeconds: number
  } | null
}
export type Review = {
  day: string
  habits: {
    id: string
    name: string
    checked: boolean
    count: number
    group: string
  }[]
  seconds: number
  sessions: number
  completed: string[]
}
export type Dashboard =
  import('../../../Frontend/src/components/Ui/analytics-data').AnalyticsData
export type User = {
  id: string
  firstName: string
  lastName: string
  email: string
}
export type GoogleIdentity = {
  googleToken: string
  googleId: string
  email: string
  firstName: string
  lastName: string
  avatar: string
}
export type Tokens = { accessToken: string; refreshToken: string }
export type Login = {
  email: string
  password: string
  firstName?: string
  lastName?: string
}
export type Preferences = {
  firstCompletion?: boolean
  conditionalUpdates?: boolean
  fields: Values
  onboardingComplete: boolean
  habitStreaks: Streaks
}

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function createApi(origin: string, development = false) {
  const url = new URL(origin)
  const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(url.hostname)
  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (url.protocol !== 'https:' &&
      !(development && local && url.protocol === 'http:'))
  ) {
    throw new Error(
      'Expected an HTTPS API origin or a local development server',
    )
  }

  // Scope concurrent reads by credential. Never coalesce writes or reuse
  // an in-flight read across a mutation boundary.
  let blocked = false
  let lost: (() => void) | undefined
  let serial = 0
  const reads = new Map<string, Promise<unknown>>()
  function request<T>(
    path: string,
    token?: string,
    body?: object,
    method = 'GET',
  ): Promise<T> {
    if (method !== 'GET') {
      if (
        blocked &&
        !path.startsWith('/api/auth/') &&
        path !== '/api/timer/heartbeat'
      )
        return Promise.reject(new ApiError(0, 'Sync paused'))
      reads.clear()
      return send<T>(path, token, body, method).finally(() => reads.clear())
    }
    const key = JSON.stringify([token, path])
    const existing = reads.get(key)
    if (existing) return existing as Promise<T>
    const flight = send<T>(path, token).finally(() => {
      if (reads.get(key) === flight) reads.delete(key)
    })
    reads.set(key, flight)
    return flight
  }
  async function send<T>(
    path: string,
    token?: string,
    body?: object,
    method = 'GET',
  ): Promise<T> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    try {
      const fresh =
        method === 'GET' && token
          ? (path.includes('?') ? '&' : '?') +
            '_fresh=' +
            Date.now() +
            '-' +
            ++serial
          : ''
      const response = await fetch(url.origin + path + fresh, {
        signal: controller.signal,
        method,
        credentials: 'omit',
        headers: {
          Accept: 'application/json',
          ...(fresh && {
            'Cache-Control': 'no-cache, no-store',
            Pragma: 'no-cache',
          }),
          ...(body && { 'Content-Type': 'application/json' }),
          ...(token && { Authorization: 'Bearer ' + token }),
        },
        body: body && JSON.stringify(body),
      })
      if (response.status === 204 && method === 'DELETE') return undefined as T
      const data = await response.json().catch(() => null)
      if (!response.ok || !data || data.success === false) {
        throw new ApiError(
          response.status,
          data?.message || data?.error || 'Could not reach Orbito',
        )
      }
      return data
    } catch (e) {
      if (token && !(e instanceof ApiError)) lost?.()
      throw e
    } finally {
      clearTimeout(timeout)
    }
  }

  return {
    pauseWrites: (value: boolean) => {
      blocked = value
      if (value) reads.clear()
    },
    onDisconnect: (fn?: () => void) => {
      lost = fn
    },
    heartbeat: (token: string, expectedSessionId: string) =>
      request('/api/timer/heartbeat', token, { expectedSessionId }, 'POST'),
    freshBoard: (token: string) => send<Board>('/api/tasks', token),
    timerUrl: url.origin + '/api/timer/events',
    report: async (token: string, month: string) =>
      (
        await request<{ data: Report }>(
          '/api/analytics/profile?month=' +
            encodeURIComponent(month) +
            '&tz=' +
            new Date().getTimezoneOffset(),
          token,
        )
      ).data,
    devices: async (token: string) =>
      (
        await request<{
          data: {
            sessions: {
              id: string
              createdAt: string
              expiresAt: string
              isExpired: boolean
            }[]
          }
        }>('/api/users/me/sessions', token)
      ).data.sessions,
    revoke: (token: string, id: string) =>
      request(
        '/api/users/me/sessions/' + encodeURIComponent(id),
        token,
        undefined,
        'DELETE',
      ),
    changePassword: (
      token: string,
      currentPassword: string,
      newPassword: string,
    ) =>
      request(
        '/api/auth/change-password',
        token,
        { currentPassword, newPassword },
        'POST',
      ),
    logoutAll: (token: string) =>
      request('/api/auth/logout-all', token, {}, 'POST'),
    renameNote: (
      token: string,
      kind: Exclude<NoteKind, 'content'>,
      id: string,
      title: string,
    ) =>
      request<{ data: { folder: Folder } }>(
        notePath(kind, id),
        token,
        { title },
        'PATCH',
      ).then((r) => r.data),
    deleteNote: (token: string, kind: NoteKind, id: string) =>
      request<{ data?: { folder: Folder } }>(
        notePath(kind, id),
        token,
        undefined,
        'DELETE',
      ).then((r) => (kind === 'folder' ? { deletedFolder: id } : r?.data)),
    folders: async (token: string) =>
      (await request<{ data: { folders: Folder[] } }>('/api/notes', token)).data
        .folders,
    folder: async (token: string, id: string) =>
      (
        await request<{ data: Note }>(
          '/api/notes/' + encodeURIComponent(id),
          token,
        )
      ).data,
    newFolder: async (token: string, title: string) =>
      (await request<{ data: Note }>('/api/notes', token, { title }, 'POST'))
        .data,
    topic: async (token: string, id: string, title: string) => {
      const { data } = await request<{
        data: { folder: Folder; topic: Named }
      }>(
        '/api/notes/' + encodeURIComponent(id) + '/topics',
        token,
        { title },
        'POST',
      )
      return { ...data.topic, folder: data.folder }
    },
    section: async (token: string, id: string, title: string) => {
      const { data } = await request<{
        data: { folder: Folder; subtopic: Named }
      }>(
        '/api/notes/topics/' + encodeURIComponent(id) + '/subtopics',
        token,
        { title },
        'POST',
      )
      return { ...data.subtopic, folder: data.folder }
    },
    addMarkdown: async (token: string, id: string, content: string) => {
      const { data } = await request<{
        data: { folder: Folder; content: Block }
      }>(
        '/api/notes/subtopics/' + encodeURIComponent(id) + '/content',
        token,
        { type: 'text', language: 'markdown', content },
        'POST',
      )
      return { ...data.content, folder: data.folder }
    },
    updateBlock: (
      token: string,
      id: string,
      content: string,
      expectedContent?: string,
    ) =>
      request<{ data: { folder: Folder; content: Block } }>(
        '/api/notes/content/' + encodeURIComponent(id),
        token,
        { content, expectedContent },
        'PATCH',
      ).then((r) => r.data),
    sessions: async (token: string, date: string, tz: number) =>
      (
        await request<{
          data: {
            goalSeconds: number
            sessions: {
              id: string
              taskName: string
              workspaceName: string | null
              start: string
              end: string
              durationSeconds: number
              running: boolean
            }[]
          }
        }>(
          '/api/analytics/sessions?date=' +
            encodeURIComponent(date) +
            '&tz=' +
            tz,
          token,
        )
      ).data,
    schedule: (
      token: string,
      id: string,
      startDate: number | null,
      expectedUpdatedAt?: number,
    ) =>
      request<Task>(
        '/api/tasks/' + encodeURIComponent(id),
        token,
        { startDate, expectedUpdatedAt },
        'PATCH',
      ),
    board: (token: string) => request<Board>('/api/tasks', token),
    newWorkspace: (token: string, name: string) =>
      request<{ data: { workspace: Workspace } }>(
        '/api/workspaces',
        token,
        { name },
        'POST',
      ),
    workspaceDetails: (
      token: string,
      id: string,
      changes: { name: string; description: string },
    ) =>
      request(
        '/api/workspaces/' + encodeURIComponent(id),
        token,
        changes,
        'PATCH',
      ),
    removeWorkspace: (token: string, id: string, expectedSessionId?: string) =>
      request(
        '/api/workspaces/' + encodeURIComponent(id),
        token,
        { expectedSessionId },
        'DELETE',
      ),
    reorderTasks: (
      token: string,
      workspaceId: string,
      status: string,
      ids: string[],
      expectedIds?: string[],
    ) =>
      request<Task[]>(
        '/api/tasks/reorder',
        token,
        { workspaceId, status, ids, expectedIds },
        'PATCH',
      ),
    editTask: (
      token: string,
      id: string,
      patch: { expectedUpdatedAt?: number } & Partial<
        Pick<
          Task,
          | 'title'
          | 'description'
          | 'plannedDurationSeconds'
          | 'priority'
          | 'workspaceId'
          | 'deadlineDate'
        >
      >,
    ) =>
      request<Task>(
        '/api/tasks/' + encodeURIComponent(id),
        token,
        patch,
        'PATCH',
      ),
    removeTask: (token: string, id: string, expectedSessionId?: string) =>
      request<void>(
        '/api/tasks/' + encodeURIComponent(id),
        token,
        { expectedSessionId },
        'DELETE',
      ),
    newTask: (
      token: string,
      workspaceId: string,
      title: string,
      minutes: number,
    ) =>
      request<Task>(
        '/api/tasks',
        token,
        { workspaceId, title, plannedDurationSeconds: minutes * 60 },
        'POST',
      ),
    confirmActive: (token: string, id: string, expectedSessionId: string) =>
      request<{ committedSeconds: number }>(
        '/api/tasks/' + encodeURIComponent(id) + '/sync',
        token,
        { expectedSessionId },
        'POST',
      ),
    taskAction: (
      token: string,
      id: string,
      action: 'start' | 'hold' | 'complete',
      expected: {
        expectedSessionId?: string
        expectedCommittedSeconds?: number
        expectedDayVersion?: number
        expectedTimerTaskVersion?: number
      } = {},
    ) =>
      request<Task>(
        '/api/tasks/' + encodeURIComponent(id) + '/' + action,
        token,
        expected,
        'POST',
      ),
    startDay: (token: string, expectedDayVersion?: number) =>
      request('/api/tasks/day/start', token, { expectedDayVersion }, 'POST'),
    endDay: (
      token: string,
      expectedSessionId?: string,
      expectedDayVersion?: number,
    ) =>
      request<Review>(
        '/api/tasks/day/end?tz=' + new Date().getTimezoneOffset(),
        token,
        { expectedSessionId, expectedDayVersion },
        'POST',
      ),
    habits: (token: string, day: string, checked: string[]) =>
      request(
        '/api/tasks/day/habits?tz=' + new Date().getTimezoneOffset(),
        token,
        { day, checked },
        'POST',
      ),
    dashboard: async (token: string) =>
      (
        await request<{ data: Dashboard }>(
          '/api/analytics/overview?tz=' + new Date().getTimezoneOffset(),
          token,
        )
      ).data,
    googleLogin: async (identity: GoogleIdentity) =>
      (
        await request<{ data: { tokens: Tokens } }>(
          '/api/auth/google/register-login',
          undefined,
          identity,
          'POST',
        )
      ).data.tokens,
    googleStatus: async (token: string) =>
      (
        await request<{
          data: { isLinked: boolean; canUnlink: boolean; hasPassword: boolean }
        }>('/api/auth/google/status', token)
      ).data,
    linkGoogle: (token: string, identity: GoogleIdentity) =>
      request(
        '/api/auth/google/link',
        token,
        {
          googleToken: identity.googleToken,
          googleId: identity.googleId,
          googleEmail: identity.email,
        },
        'POST',
      ),
    unlinkGoogle: (token: string) =>
      request('/api/auth/google/unlink', token, undefined, 'DELETE'),
    login: async (body: Login, register = false) =>
      (
        await request<{ data: { tokens: Tokens } }>(
          '/api/auth/' + (register ? 'register' : 'login'),
          undefined,
          body,
          'POST',
        )
      ).data.tokens,
    refresh: async (refreshToken: string) =>
      (
        await request<{ data: { tokens: Tokens } }>(
          '/api/auth/refresh-token',
          undefined,
          { refreshToken },
          'POST',
        )
      ).data.tokens,
    logout: (refreshToken: string) =>
      request('/api/auth/logout', undefined, { refreshToken }, 'POST'),
    recover: (email: string) =>
      request('/api/auth/forgot-password', undefined, { email }, 'POST'),
    reset: (token: string, password: string) =>
      request(
        '/api/auth/reset-password',
        undefined,
        { token, password },
        'POST',
      ),
    updateName: (token: string, firstName: string, lastName: string) =>
      request('/api/auth/profile', token, { firstName, lastName }, 'PUT'),
    profile: async (token: string) =>
      (await request<{ data: { user: User } }>('/api/auth/profile', token)).data
        .user,
    ready: () => request<{ database: boolean }>('/health/ready'),
    preferences: (
      token: string,
      patch?: Values,
      finish = false,
      baseline?: Preferences,
    ) =>
      request<Preferences>(
        '/api/preferences?tz=' + new Date().getTimezoneOffset(),
        token,
        patch || finish
          ? {
              ...patch,
              ...(finish && { onboardingComplete: true }),
              ...(baseline?.conditionalUpdates && {
                _expected: Object.fromEntries(
                  Object.keys(patch ?? {}).map((k) => [
                    k,
                    baseline.fields[k] ?? null,
                  ]),
                ),
              }),
            }
          : undefined,
        finish || patch ? 'PATCH' : 'GET',
      ),
  }
}

export function timerGuard(board: Board | undefined, task: Task) {
  return {
    expectedSessionId: board?.activeSession?.id ?? '',
    expectedDayVersion: board?.dayVersion,
    expectedTimerTaskVersion: task.updatedAt,
  }
}
