import {
  type App,
  type C,
  type DB,
  type Row,
  id,
  ms,
  fail,
  ok,
  clean,
  day,
  date,
  offset,
} from './core'
import { review } from './preferences'
const statuses = ['TODO', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED']
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']
const selectTasks = `select t.*,coalesce((select sum("durationSeconds") from task_sessions where "taskId"=t.id),0)::int as "spentSeconds" from tasks t where t."userId"=$1`
const listSpaces = async (db: DB, uid: string) =>
  (
    await db.all(
      'select * from workspaces where "userId"=$1 order by name',
      uid,
    )
  ).map(ms)
async function space(db: DB, uid: string, wid: string) {
  return (
    (await db.one(
      'select * from workspaces where "userId"=$1 and id=$2',
      uid,
      wid,
    )) || fail(404, 'Workspace not found')
  )
}
export async function task(c: C, key: string) {
  return (
    (await c.var.db.one(selectTasks + ' and t.id=$2', c.var.user.id, key)) ||
    fail(404, 'Task not found')
  )
}
export async function active(db: DB, uid: string) {
  return db.one(
    'select * from task_sessions where "userId"=$1 and "endedAt" is null order by "startedAt" desc limit 1',
    uid,
  )
}
function session(s: Row) {
  return s
    ? {
        id: s.id,
        taskId: s.taskId,
        startedAt: +s.startedAt,
        endedAt: s.endedAt ? +s.endedAt : null,
        committedSeconds: s.durationSeconds || 0,
      }
    : null
}
async function activity(c: C, kind: string, t: Row, meta: Row = {}) {
  const { db, user } = c.var
  const daily = await db.one(
    `insert into daily_analytics(id,"userId","analyticsDate","createdTaskCount","completedTaskCount","totalSessions","totalFocusSeconds","updatedAt") values($1,$2,current_date,$3,$4,$5,$6,now()) on conflict ("userId","analyticsDate") do update set "createdTaskCount"=daily_analytics."createdTaskCount"+excluded."createdTaskCount","completedTaskCount"=daily_analytics."completedTaskCount"+excluded."completedTaskCount","totalSessions"=daily_analytics."totalSessions"+excluded."totalSessions","totalFocusSeconds"=daily_analytics."totalFocusSeconds"+excluded."totalFocusSeconds","updatedAt"=now() returning id`,
    id(),
    user.id,
    Number(kind === 'TASK_CREATED'),
    Number(kind === 'TASK_COMPLETED'),
    Number(kind === 'SESSION_COMPLETED'),
    meta.seconds || 0,
  )
  await db.one(
    'insert into daily_activities(id,"dailyAnalyticsId","taskId",type,metadata) values($1,$2,$3,$4,$5)',
    id(),
    daily.id,
    kind === 'TASK_DELETED' ? null : t.id,
    kind,
    JSON.stringify({ taskId: t.id, ...meta }),
  )
}
async function nextPosition(c: C, wid: string, status: string) {
  return (
    await c.var.db.one(
      'select coalesce(max(position)+1,0) pos from tasks where "userId"=$1 and "workspaceId"=$2 and status=$3',
      c.var.user.id,
      wid,
      status,
    )
  ).pos
}
async function column(c: C, wid: string, status: string) {
  return (
    await c.var.db.all(
      'select id from tasks where "userId"=$1 and "workspaceId"=$2 and status=$3 order by position,"updatedAt" desc',
      c.var.user.id,
      wid,
      status,
    )
  ).map((t) => t.id as string)
}
async function order(c: C, ids: string[]) {
  await c.var.db.one(
    'update tasks t set position=i.pos-1,"updatedAt"=now() from unnest($1::text[]) with ordinality i(id,pos) where t.id=i.id and t.position<>i.pos-1 and t."userId"=$2',
    ids,
    c.var.user.id,
  )
}
async function close(c: C, t: Row, s: Row, cap = false) {
  const { db } = c.var,
    now = Date.now(),
    elapsed = Math.max(0, Math.floor((now - s.startedAt) / 1000))
  const seconds =
    cap && t.plannedDurationSeconds
      ? Math.min(
          elapsed,
          Math.max(
            0,
            t.plannedDurationSeconds -
              t.spentSeconds +
              (s.durationSeconds || 0),
          ),
        )
      : elapsed
  await db.one(
    'update task_sessions set "endedAt"=$2,"durationSeconds"=$3,"updatedAt"=now() where id=$1 and "endedAt" is null',
    s.id,
    new Date(seconds < elapsed ? +s.startedAt + seconds * 1000 : now),
    seconds,
  )
  await db.one(
    'update tasks set "actualDurationSeconds"="actualDurationSeconds"+$2,"updatedAt"=now() where id=$1',
    t.id,
    seconds,
  )
  if (seconds) await activity(c, 'SESSION_COMPLETED', t, { seconds })
}
export async function transition(
  c: C,
  t: Row,
  status: string,
  wid = t.workspaceId,
  index?: number,
  move = false,
) {
  const { user, db } = c.var
  if (t.status === 'COMPLETED') {
    if (status === 'COMPLETED' && !move) return t
    fail(400, move ? 'Cannot move a completed task' : 'Task is locked')
  }
  if (!statuses.includes(status)) fail(400, 'Invalid status')
  if (wid !== t.workspaceId) await space(db, user.id, wid)
  const running = await active(db, user.id),
    open = running?.taskId === t.id ? running : null
  const changed = status !== t.status
  if (status === 'IN_PROGRESS' && (changed || !move)) {
    if (!move && t.startDate > Date.now())
      fail(400, 'Task cannot be started before its start date')
    if (!user.dayActive) fail(409, 'Start your day before starting a task')
    if (running && !open)
      fail(
        400,
        move
          ? 'Cannot start task while another is active'
          : 'Another task is already active',
      )
    if (!open)
      await db.one(
        `insert into task_sessions(id,"userId","taskId","startedAt","updatedAt","leaseUntil") values($1,$2,$3,now(),now(),(clock_timestamp() at time zone 'UTC') + interval '20 minutes')`,
        id(),
        user.id,
        t.id,
      )
  }
  if (!changed && wid === t.workspaceId && index == null) return t
  const live =
    t.spentSeconds +
    (open
      ? Math.floor((Date.now() - open.startedAt) / 1000) -
        (open.durationSeconds || 0)
      : 0)
  if (status === 'COMPLETED' && live + 2 < t.plannedDurationSeconds * 0.75)
    fail(
      400,
      'Complete becomes available after 75% of the planned time is used',
    )
  if (changed && open) await close(c, t, open, status === 'COMPLETED')
  const ids = (await column(c, wid, status)).filter((k) => k !== t.id)
  ids.splice(index == null ? ids.length : Math.max(0, index), 0, t.id)
  await db.one(
    `update tasks set status=$2::text::"TaskStatus","workspaceId"=$3,"startedAt"=case when $2::text='IN_PROGRESS' then coalesce("startedAt",now()) else "startedAt" end,"completedAt"=case when $2::text='COMPLETED' then now() else "completedAt" end,"updatedAt"=now() where id=$1`,
    t.id,
    status,
    wid,
  )
  await order(c, ids)
  if (changed || wid !== t.workspaceId)
    await order(c, await column(c, t.workspaceId, t.status))
  if (changed)
    await activity(
      c,
      status === 'COMPLETED'
        ? 'TASK_COMPLETED'
        : status === 'IN_PROGRESS'
          ? 'TASK_STARTED'
          : 'STATUS_CHANGED',
      t,
      status === 'ON_HOLD' || status === 'TODO'
        ? { from: t.status, to: status }
        : {},
    )
  return task(c, t.id)
}
function input(b: Row, old?: Row) {
  const r: Row = {
    description: '',
    priority: 'MEDIUM',
    status: 'TODO',
    plannedDurationSeconds: 0,
    ...old,
    ...b,
  }
  const errors: string[] = []
  r.title = clean(r.title)
  r.description = clean(r.description)
  r.workspaceId = clean(r.workspaceId)
  if (!r.title) errors.push('Title is required')
  else if (r.title.length > 200)
    errors.push('Title must be less than 200 characters')
  if (!r.workspaceId) errors.push('Workspace ID is required')
  if (!r.status) errors.push('Status is required')
  else if (!statuses.includes(r.status))
    errors.push('Status must be one of: ' + statuses.join(', '))
  if (!r.priority) errors.push('Priority is required')
  else if (!priorities.includes(r.priority))
    errors.push('Priority must be one of: ' + priorities.join(', '))
  r.plannedDurationSeconds =
    typeof r.plannedDurationSeconds === 'string'
      ? parseInt(r.plannedDurationSeconds)
      : r.plannedDurationSeconds
  if (
    !Number.isInteger(r.plannedDurationSeconds) ||
    r.plannedDurationSeconds < 0 ||
    r.plannedDurationSeconds > 2147483647
  )
    errors.push('plannedDurationSeconds must be a non-negative integer')
  for (const k of ['startDate', 'deadlineDate'])
    if (r[k] === '') r[k] = null
    else if (r[k] != null) {
      r[k] = new Date(r[k])
      if (isNaN(+r[k])) errors.push(k + ' is invalid')
    }
  if (r.startDate && r.deadlineDate && r.deadlineDate < r.startDate)
    errors.push('Deadline must be after the start date')
  if (errors.length) fail(400, errors.join(', '))
  return r
}
export function board(app: App) {
  app.get('/api/workspaces', async (c) =>
    ok(c, { workspaces: await listSpaces(c.var.db, c.var.user.id) }),
  )
  app.get('/api/workspaces/:id', async (c) => {
    const { db, user } = c.var,
      w = await space(db, user.id, c.req.param('id'))
    return ok(c, {
      workspace: ms(w),
      taskCount: (
        await db.one(
          'select count(*)::int from tasks where "workspaceId"=$1',
          w.id,
        )
      ).count,
    })
  })
  for (const create of [true, false])
    app.on(
      create ? 'POST' : 'PATCH',
      create ? '/api/workspaces' : '/api/workspaces/:id',
      async (c) => {
        const { db, user, body: b } = c.var,
          old: Row = create
            ? { id: id(), tint: 'lavender', icon: 'folder' }
            : await space(db, user.id, c.req.param('id')!)
        if (
          !create &&
          !['name', 'description', 'tint', 'icon'].some((k) => k in b)
        )
          fail(400, 'No valid fields to update')
        const name = clean('name' in b ? b.name : old.name)
        if (!name)
          fail(400, create ? 'Name is required' : 'Name cannot be empty')
        if (name.length > 100) fail(400, 'Name must be at most 100 characters')
        for (const k of ['tint', 'icon'])
          if (k in b && !/^[a-z0-9_-]{1,30}$/i.test(clean(b[k])))
            fail(400, (k === 'icon' ? 'Icon' : 'Tint') + ' is invalid')
        const w = await db.one(
          create
            ? 'insert into workspaces(id,name,description,tint,icon,"userId","updatedAt") values($1,$2,$3,$4,$5,$6,now()) returning *'
            : 'update workspaces set name=$2,description=$3,tint=$4,icon=$5,"updatedAt"=now() where id=$1 and "userId"=$6 returning *',
          old.id,
          name,
          'description' in b ? clean(b.description) : old.description,
          clean(b.tint) || old.tint,
          clean(b.icon) || old.icon,
          user.id,
        )
        return ok(
          c,
          { workspace: ms(w) },
          create
            ? 'Workspace created successfully'
            : 'Workspace updated successfully',
          create ? 201 : 200,
        )
      },
    )
  app.delete('/api/workspaces/:id', async (c) => {
    if (
      !(await c.var.db.one(
        'delete from workspaces where id=$1 and "userId"=$2 returning id',
        c.req.param('id'),
        c.var.user.id,
      ))
    )
      fail(404, 'Workspace not found')
    return ok(c, undefined, 'Workspace deleted successfully')
  })
  app.get('/api/tasks', async (c) => {
    const { db, user } = c.var,
      { workspaceId, status } = c.req.query()
    const tasks = await db.all(
      selectTasks +
        ` and ($2::text is null or "workspaceId"=$2) and ($3::text is null or status::text=$3) order by "workspaceId",position`,
      user.id,
      workspaceId || null,
      status && statuses.includes(status) ? status : null,
    )
    return c.json({
      tasks: tasks.map(ms),
      dayActive: user.dayActive,
      dayVersion: user.dayVersion,
      workspaces: await listSpaces(db, user.id),
      activeSession: session(await active(db, user.id)),
    })
  })
  app.get('/api/tasks/today', async (c) =>
    c.json(
      (
        await c.var.db.all(
          `select *,"actualDurationSeconds" as "spentSeconds" from tasks where "userId"=$1 and (status in ('TODO','IN_PROGRESS') or "updatedAt">=current_date) order by "workspaceId",position`,
          c.var.user.id,
        )
      ).map(ms),
    ),
  )
  app.get('/api/tasks/:id', async (c) => {
    const t = await task(c, c.req.param('id')),
      s = await active(c.var.db, c.var.user.id)
    return c.json({
      ...ms(t),
      activeSession: s?.taskId === t.id ? session(s) : null,
    })
  })
  app.get('/api/tasks/:id/sessions', async (c) => {
    const t = await task(c, c.req.param('id'))
    c.header('Cache-Control', 'private, no-store')
    return c.json(
      (
        await c.var.db.all(
          'select * from task_sessions where "taskId"=$1 and "userId"=$2 order by "startedAt" desc,id desc',
          t.id,
          c.var.user.id,
        )
      ).map(session),
    )
  })
  app.post('/api/tasks', async (c) => {
    const { db, user, body } = c.var,
      r = input(body)
    await space(db, user.id, r.workspaceId)
    if (r.status === 'IN_PROGRESS') {
      if (!user.dayActive) fail(409, 'Start your day before starting a task')
      if (await active(db, user.id))
        fail(
          400,
          'Cannot create an IN_PROGRESS task while another task is active',
        )
    }
    const pos = await nextPosition(c, r.workspaceId, r.status)
    const t = await db.one(
      'insert into tasks(id,"userId","workspaceId",title,description,status,priority,position,"plannedDurationSeconds","startDate","deadlineDate","startedAt","completedAt","updatedAt") values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now()) returning *',
      id(),
      user.id,
      r.workspaceId,
      r.title,
      r.description,
      r.status,
      r.priority,
      pos,
      r.plannedDurationSeconds,
      r.startDate,
      r.deadlineDate,
      r.status === 'IN_PROGRESS' ? new Date() : null,
      r.status === 'COMPLETED' ? new Date() : null,
    )
    await activity(c, 'TASK_CREATED', t, {
      title: t.title,
      workspaceId: t.workspaceId,
    })
    if (r.status === 'IN_PROGRESS') {
      await db.one(
        `insert into task_sessions(id,"userId","taskId","startedAt","updatedAt","leaseUntil") values($1,$2,$3,now(),now(),(clock_timestamp() at time zone 'UTC') + interval '20 minutes')`,
        id(),
        user.id,
        t.id,
      )
      await activity(c, 'TASK_STARTED', t)
    }
    if (r.status === 'COMPLETED') await activity(c, 'TASK_COMPLETED', t)
    return c.json({ ...ms(t), spentSeconds: 0 }, 201)
  })
  app.patch('/api/tasks/reorder', async (c) => {
    const { db, user, body: b } = c.var,
      { workspaceId, status, ids } = b
    if (!clean(workspaceId)) fail(400, 'Workspace ID is required')
    if (!statuses.includes(status)) fail(400, 'Valid status is required')
    if (!Array.isArray(ids)) fail(400, 'ids must be an array')
    const current = await column(c, workspaceId, status)
    if (
      'expectedIds' in b &&
      JSON.stringify(current) !== JSON.stringify(b.expectedIds)
    )
      fail(
        409,
        'Task order changed elsewhere. Review the new order and try again.',
      )
    const valid = new Set(current)
    await order(c, [
      ...new Set<string>([...ids.filter((k) => valid.has(k)), ...current]),
    ])
    return c.json(
      (
        await db.all(
          selectTasks + ' and "workspaceId"=$2 and status=$3 order by position',
          user.id,
          workspaceId,
          status,
        )
      ).map(ms),
    )
  })
  app.patch('/api/tasks/:id', async (c) => {
    const { db, user, body: b } = c.var,
      t = await task(c, c.req.param('id'))
    if (t.status === 'COMPLETED') fail(400, 'Cannot update a completed task')
    if ('expectedUpdatedAt' in b && b.expectedUpdatedAt !== +t.updatedAt)
      fail(409, 'Task changed elsewhere. Reopen it before saving.')
    const r = input(b, t),
      changes = [
        'title',
        'description',
        'workspaceId',
        'priority',
        'plannedDurationSeconds',
        'startDate',
        'deadlineDate',
      ].filter((k) => k in b)
    if (!changes.length) return c.json(ms(t))
    const moved = t.workspaceId !== r.workspaceId
    if (moved) await space(db, user.id, r.workspaceId)
    const pos = moved
      ? await nextPosition(c, r.workspaceId, t.status)
      : t.position
    await db.one(
      'update tasks set title=$2,description=$3,"workspaceId"=$4,priority=$5,"plannedDurationSeconds"=$6,"startDate"=$7,"deadlineDate"=$8,position=$9,"updatedAt"=now() where id=$1',
      t.id,
      r.title,
      r.description,
      r.workspaceId,
      r.priority,
      r.plannedDurationSeconds,
      r.startDate,
      r.deadlineDate,
      pos,
    )
    if (moved) await order(c, await column(c, t.workspaceId, t.status))
    await activity(
      c,
      t.priority !== r.priority
        ? 'PRIORITY_CHANGED'
        : +t.deadlineDate !== +r.deadlineDate
          ? 'DEADLINE_CHANGED'
          : 'TASK_UPDATED',
      t,
      { changes },
    )
    return c.json(ms(await task(c, t.id)))
  })
  app.delete('/api/tasks/:id', async (c) => {
    const { db, user } = c.var,
      t = await task(c, c.req.param('id')),
      s = await active(db, user.id)
    if (s?.taskId === t.id) await close(c, t, s)
    await db.one('delete from tasks where id=$1', t.id)
    await activity(c, 'TASK_DELETED', t, {
      title: t.title,
      workspaceId: t.workspaceId,
    })
    await order(c, await column(c, t.workspaceId, t.status))
    return c.body(null, 204)
  })
  app.patch('/api/tasks/:id/move', async (c) => {
    const t = await task(c, c.req.param('id')),
      b = c.var.body
    return c.json(
      ms(
        await transition(
          c,
          t,
          b.status || t.status,
          b.workspaceId || t.workspaceId,
          b.index,
          true,
        ),
      ),
    )
  })
  app.post('/api/tasks/:id/sync', async (c) => {
    const t = await task(c, c.req.param('id')),
      s = await active(c.var.db, c.var.user.id)
    if (s?.taskId !== t.id) fail(400, 'No active session')
    const committedSeconds = Math.max(
      s.durationSeconds ?? 0,
      Math.floor((Date.now() - s.startedAt) / 1000),
    )
    await c.var.db.one(
      'update task_sessions set "durationSeconds"=$2,"updatedAt"=now() where id=$1 and "endedAt" is null',
      s.id,
      committedSeconds,
    )
    return c.json({ committedSeconds })
  })
  app.post('/api/tasks/day/start', async (c) => {
    const dayState = await c.var.db.one(
      'update users set "dayActive"=true,"dayVersion"="dayVersion"+(not "dayActive")::int where id=$1 returning "dayActive","dayVersion"',
      c.var.user.id,
    )
    return c.json(dayState)
  })
  app.post('/api/tasks/day/end', async (c) => {
    const { db, user } = c.var,
      s = await active(db, user.id)
    let paused
    if (s) {
      const t = await task(c, s.taskId)
      paused = t.title
      await transition(c, t, 'ON_HOLD')
    }
    const tz = offset(c),
      today = date(Date.now() - tz),
      start = Date.parse(today) + tz,
      end = start + day
    const { patch, habits } = review(user.preferences, today)
    const dayState = await db.one(
      'update users set "dayActive"=false,"dayVersion"="dayVersion"+"dayActive"::int,preferences=preferences||$2::jsonb where id=$1 returning "dayActive","dayVersion"',
      user.id,
      JSON.stringify(patch),
    )
    const completed = (
      await db.all(
        'select title from tasks where "userId"=$1 and "completedAt">=$2 and "completedAt"<$3 order by "completedAt"',
        user.id,
        new Date(start),
        new Date(end),
      )
    ).map((r) => r.title)
    const sessions = await db.all(
      'select t.title,s.* from task_sessions s join tasks t on t.id=s."taskId" where s."userId"=$1 and s."startedAt"<$3 and s."endedAt">$2 order by s."startedAt"',
      user.id,
      new Date(start),
      new Date(end),
    )
    const tasks = new Map<string, Row>()
    let seconds = 0
    for (const r of sessions) {
      const item = tasks.get(r.taskId) || { title: r.title, seconds: 0 }
      const delta = Math.max(
        0,
        Math.floor(
          (Math.min(end, r.endedAt) - Math.max(start, r.startedAt)) / 1000,
        ),
      )
      item.seconds += delta
      seconds += delta
      tasks.set(r.taskId, item)
    }
    return c.json({
      ...dayState,
      paused,
      habits,
      day: today,
      completed,
      tasks: [...tasks.values()],
      seconds,
      sessions: sessions.length,
    })
  })
  for (const [action, status] of Object.entries({
    start: 'IN_PROGRESS',
    hold: 'ON_HOLD',
    complete: 'COMPLETED',
  }))
    app.post('/api/tasks/:id/' + action, async (c) =>
      c.json(
        ms(await transition(c, await task(c, c.req.param('id')!), status)),
      ),
    )
}
