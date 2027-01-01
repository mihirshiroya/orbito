import {
  DB,
  connect,
  fail,
  type App,
  type Row,
  type Env,
  type Connection,
} from './core'
import { active, transition, task } from './board'
async function state(db: DB, uid: string) {
  const dayState = await db.one(
    'select "dayActive","dayVersion" from users where id=$1',
    uid,
  )
  const row = await db.one(
    `select t.*,w.name,s.id as "sessionId",s."durationSeconds" as "committedSeconds",s."startedAt" as running,coalesce((select sum("durationSeconds") from task_sessions where "taskId"=t.id and "endedAt" is not null),0)::int as spent from tasks t join workspaces w on w.id=t."workspaceId" left join task_sessions s on s."taskId"=t.id and s."endedAt" is null where t."userId"=$1 and (s.id is not null or t.status='ON_HOLD') order by s."startedAt" desc nulls last,t."updatedAt" desc limit 1`,
    uid,
  )
  const serverTime = Date.now(),
    plannedSeconds = row?.plannedDurationSeconds || 0,
    spentSeconds =
      (row?.spent || 0) +
      (row?.running
        ? Math.max(0, Math.floor((serverTime - row.running) / 1000))
        : 0)
  return {
    ...dayState,
    status: row?.running ? 'running' : row ? 'paused' : 'idle',
    sessionType: !row
      ? 'none'
      : plannedSeconds && spentSeconds >= plannedSeconds
        ? 'overtime'
        : 'focus',
    taskId: row?.id ?? null,
    taskTitle: row?.title || '',
    workspaceId: row?.workspaceId ?? null,
    workspaceName: row?.name || '',
    plannedSeconds,
    spentSeconds,
    remainingSeconds: Math.max(0, plannedSeconds - spentSeconds),
    taskVersion: row ? +row.updatedAt : 0,
    sessionId: row?.sessionId ?? '',
    committedSeconds: row?.committedSeconds ?? 0,
    sessionStartedAt: row?.running ? +row.running : null,
    serverTime,
  }
}
export function timer(app: App, factory: (env: Env) => Connection) {
  app.post('/api/timer/heartbeat', async (c) => {
    const { db, user, body } = c.var
    if (!body.expectedSessionId) fail(400, 'Session required')
    const renewed = await db.one(
      `update task_sessions set "leaseUntil"=(clock_timestamp() at time zone 'UTC') + interval '20 minutes'
      where id=$1 and "userId"=$2 and "endedAt" is null and ("leaseUntil" is null or "leaseUntil">clock_timestamp() at time zone 'UTC') returning id`,
      body.expectedSessionId,
      user.id,
    )
    if (!renewed)
      fail(409, 'Timer changed on another device. Refresh before trying again.')
    return c.json({ ok: true })
  })
  app.get('/api/timer', async (c) =>
    c.json(await state(c.var.db, c.var.user.id)),
  )
  for (const action of ['start', 'pause', 'toggle', 'reset'])
    app.post('/api/timer/' + action, async (c) => {
      const { db, user, body } = c.var,
        s = await active(db, user.id)
      if (action === 'start' || (action === 'toggle' && !s)) {
        const key = body.taskId || (await state(db, user.id)).taskId
        if (!key)
          fail(
            400,
            'No paused task to resume. Start a task from the board first.',
          )
        await transition(c, await task(c, key), 'IN_PROGRESS')
      } else if (s) {
        if (action === 'reset')
          await db.one('delete from task_sessions where id=$1', s.id)
        await transition(c, await task(c, s.taskId), 'ON_HOLD')
      }
      return c.json(await state(db, user.id))
    })
  app.get('/api/timer/events', async (c) => {
    const res = await channel(c.env, c.var.user.id, factory).fetch(
      new Request('https://timer/events'),
    )
    return new Response(res.body, { status: res.status, headers: res.headers })
  })
}

// Keep each user's streams in one Durable Object, even when the task write
// and the open stream are handled by different Worker isolates.
const local = new Map<string, TimerHub>()
function channel(env: Env, uid: string, factory: (env: Env) => Connection) {
  if (env.TIMERS) return env.TIMERS.getByName(uid)
  if (!local.has(uid))
    local.set(uid, new TimerHub(uid, env, factory, () => local.delete(uid)))
  return local.get(uid)!
}
export async function signalTimer(
  env: Env,
  uid: string,
  factory: (env: Env) => Connection,
) {
  if (!env.TIMERS && !local.has(uid)) return
  await channel(env, uid, factory).fetch(
    new Request('https://timer/change', { method: 'POST' }),
  )
}

export class TimerHub {
  private listeners = new Set<() => void>()
  constructor(
    private uid: string,
    private env: Env,
    private factory: (env: Env) => Connection,
    private empty?: () => void,
  ) {}
  async fetch(request: Request) {
    if (request.method === 'POST') {
      for (const wake of this.listeners) wake()
      return new Response(null, { status: 204 })
    }
    let closed = false,
      dirty = false,
      last: Row | undefined,
      timeout: ReturnType<typeof setTimeout> | undefined
    let waiting: (() => void) | undefined
    const wake = () => {
      dirty = true
      waiting?.()
    }
    const close = () => {
      closed = true
      wake()
      this.listeners.delete(wake)
      if (!this.listeners.size) this.empty?.()
    }
    const encoder = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        this.listeners.add(wake)
        const emit = (event: string, data: Row) => {
          if (!closed)
            controller.enqueue(
              encoder.encode(
                'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n',
              ),
            )
        }
        const loop = async () => {
          while (!closed) {
            dirty = false
            const conn = this.factory(this.env)
            try {
              await conn.connect()
              const db = new DB(conn)
              if (last?.status === 'running')
                await db.one('select orbito_expire_timer($1)', this.uid)
              const next = await state(db, this.uid)
              if (
                last &&
                last.taskId === next.taskId &&
                last.sessionId === next.sessionId &&
                last.remainingSeconds > 0 &&
                next.status === 'running' &&
                next.plannedSeconds > 0 &&
                !next.remainingSeconds
              )
                emit('completed', next)
              emit('state', next)
              last = next
            } catch {
              emit('unavailable', { message: 'The database is unavailable.' })
            } finally {
              await conn.end().catch(() => {})
            }
            if (closed || dirty) continue
            const delay =
              last?.status === 'running' && last.remainingSeconds > 0
                ? Math.min(5000, last.remainingSeconds * 1000 + 500)
                : 5000
            await new Promise<void>((resolve) => {
              waiting = resolve
              timeout = setTimeout(resolve, delay)
            })
            if (timeout !== undefined) clearTimeout(timeout)
            waiting = undefined
          }
        }
        void loop().catch((e) => {
          close()
          controller.error(e)
        })
      },
      cancel: close,
    })
    return new Response(body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    })
  }
}

export class Timers {
  private hub: TimerHub
  constructor(state: DurableObjectState, env: Env) {
    this.hub = new TimerHub(state.id.name!, env, connect)
  }
  fetch(request: Request) {
    return this.hub.fetch(request)
  }
}
