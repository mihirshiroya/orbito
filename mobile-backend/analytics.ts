import { type App, type C, type Row, day, date, offset, ok, fail } from './core'
import { tiers } from './tiers'
const hour = 3600000
const minutes = (ms: number) => Math.round(ms / 60000)
const delta = (n: number, prev: number) =>
  prev ? Math.round(((n - prev) * 100) / prev) : n ? 100 : 0
const series = <T>(count: number, fn: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => fn(i))
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
async function activity(c: C, now: number) {
  const rows = await c.var.db.all(
    `select a.id,a.type,a.metadata,a."createdAt",t.title,w.name from daily_activities a join daily_analytics d on d.id=a."dailyAnalyticsId" left join tasks t on t.id=a."taskId" left join workspaces w on w.id=coalesce(t."workspaceId",a.metadata->>'workspaceId') and w."userId"=$1 where d."userId"=$1 order by a."createdAt" desc limit 8`,
    c.var.user.id,
  )
  return rows.map((r) => {
    const meta = r.metadata || {},
      title = '"' + (r.title || meta.title || 'a task') + '"',
      m = Math.round((meta.seconds || 0) / 60)
    const duration =
      m < 60
        ? m + ' min'
        : Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '')
    const labels: Row = {
      TODO: 'To do',
      IN_PROGRESS: 'In progress',
      ON_HOLD: 'On hold',
      COMPLETED: 'Completed',
    }
    const text: Row = {
      TASK_CREATED: 'Created ' + title,
      TASK_COMPLETED: 'Completed ' + title,
      TASK_STARTED: 'Started working on ' + title,
      SESSION_COMPLETED: 'Logged a ' + duration + ' focus session on ' + title,
      SESSION_STARTED: 'Started a focus session on ' + title,
      STATUS_CHANGED:
        'Moved ' +
        title +
        ' to ' +
        (labels[meta.to] || meta.to || 'a new status'),
      PRIORITY_CHANGED: 'Changed priority of ' + title,
      DEADLINE_CHANGED: 'Updated the deadline of ' + title,
      TASK_DELETED: 'Deleted ' + title,
    }
    const kind: Row = {
      TASK_CREATED: 'created',
      TASK_COMPLETED: 'completed',
      TASK_STARTED: 'focus',
      SESSION_COMPLETED: 'focus',
      SESSION_STARTED: 'focus',
      TASK_DELETED: 'milestone',
    }
    const elapsed = Math.floor((now - r.createdAt) / 60000),
      ago =
        elapsed < 1
          ? 'just now'
          : elapsed < 60
            ? elapsed + 'm ago'
            : elapsed < 1440
              ? Math.floor(elapsed / 60) + 'h ago'
              : elapsed < 43200
                ? Math.floor(elapsed / 1440) + 'd ago'
                : r.createdAt.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  })
    return {
      id: r.id,
      kind: kind[r.type] || 'comment',
      type: r.type,
      text: text[r.type] || 'Updated ' + title,
      meta: r.name || 'Workspace',
      ago,
      at: +r.createdAt,
    }
  })
}
export function analytics(app: App) {
  app.get('/api/analytics/sessions', async (c) => {
    const tz = offset(c),
      now = Date.now(),
      key = c.req.query('date') || date(now - tz),
      from = Date.parse(key) + tz,
      to = from + day
    if (!Number.isFinite(from) || date(from - tz) !== key)
      fail(400, 'date must be YYYY-MM-DD')
    const rows = await c.var.db.all(
      'select s.*,t.title,w.name from task_sessions s join tasks t on t.id=s."taskId" left join workspaces w on w.id=t."workspaceId" where s."userId"=$1 and s."startedAt"<$3 and (s."endedAt" is null or s."endedAt">$2) order by s."startedAt"',
      c.var.user.id,
      new Date(from),
      new Date(to),
    )
    const sessions = rows
      .map((s) => {
        const start = Math.max(from, s.startedAt),
          end = Math.min(to, Math.max(s.startedAt, s.endedAt || now))
        return {
          id: s.id,
          taskId: s.taskId,
          taskName: s.title || 'Untitled task',
          workspaceName: s.name,
          start: new Date(start),
          end: new Date(end),
          durationSeconds: Math.max(0, Math.floor((end - start) / 1000)),
          running: !s.endedAt,
        }
      })
      .filter((s) => s.durationSeconds || s.running)
    return ok(c, { date: key, goalSeconds: 14400, sessions })
  })
  for (const profile of [true, false])
    app.get(
      '/api/analytics/' + (profile ? 'profile' : 'overview'),
      async (c) => {
        const { db, user } = c.var,
          tz = offset(c),
          now = Date.now(),
          today = Date.parse(date(now - tz)),
          week = today - ((new Date(today).getUTCDay() + 6) % 7) * day,
          year = Date.parse(date(today).slice(0, 4) + '-01-01')
        const tasks = await db.all(
          'select "createdAt","deadlineDate","completedAt" from tasks where "userId"=$1',
          user.id,
        )
        const sessions = await db.all(
          'select "startedAt","endedAt","durationSeconds" from task_sessions where "userId"=$1 and "startedAt"<$2 and ("endedAt" is null or "endedAt">$3)',
          user.id,
          new Date(today + day + tz),
          new Date(profile ? 0 : Math.min(year, week - 7 * day) + tz),
        )
        const focus: Record<number, number> = {},
          completed: Record<number, number> = {},
          hours: Record<number, number> = {},
          started: Record<number, number> = {}
        const floor = (v: number) => Math.floor(v / day) * day
        let longestSessionSeconds = 0
        for (const t of tasks)
          if (t.completedAt) {
            const k = floor(t.completedAt - tz)
            completed[k] = (completed[k] || 0) + 1
          }
        for (const s of sessions) {
          const start = s.startedAt - tz,
            end = (s.endedAt || now) - tz
          started[floor(start)] = (started[floor(start)] || 0) + 1
          longestSessionSeconds = Math.max(
            longestSessionSeconds,
            s.durationSeconds != null && s.endedAt
              ? s.durationSeconds
              : Math.floor((end - start) / 1000),
          )
          for (let p = start; p < end;) {
            const d = floor(p),
              stop = Math.min(end, d + day)
            focus[d] = (focus[d] || 0) + stop - p
            p = stop
          }
          for (
            let p = Math.max(Math.min(week, today - day), start);
            p < Math.min(end, now - tz);
          ) {
            const h = Math.floor(p / hour) * hour,
              stop = Math.min(end, h + hour, now - tz)
            hours[h] = (hours[h] || 0) + stop - p
            p = stop
          }
        }
        const heatmap = series((today - year) / day + 1, (i) => {
          const k = year + i * day,
            m = minutes(focus[k] || 0),
            n = completed[k] || 0
          return {
            date: date(k),
            minutes: m,
            completed: n,
            value: !m
              ? Number(n > 0)
              : m < 30
                ? 1
                : m < 90
                  ? 2
                  : m < 180
                    ? 3
                    : 4,
          }
        })
        const range = (map: Record<number, number>, a: number, b: number) =>
          sum(series((b - a) / day, (i) => map[a + i * day] || 0))
        if (!profile) {
          const metrics = [
            ['focus', 'Focus time', 'minutes'],
            ['tasks', 'Tasks completed', 'count'],
            ['rate', 'Completion rate', 'percent'],
            ['sessions', 'Focus sessions', 'count'],
          ].map(([key, label, unit]) => {
            function value(a: number, b: number) {
              if (key === 'focus') return minutes(range(focus, a, b))
              if (key === 'sessions') return range(started, a, b)
              const n = range(completed, a, b)
              if (key === 'tasks') return n
              const total = tasks.filter((t) =>
                [t.completedAt, t.createdAt, t.deadlineDate].some(
                  (v) => v && v >= a + tz && v < b + tz,
                ),
              ).length
              return total ? Math.round((n * 100) / total) : 0
            }
            return {
              key,
              label,
              unit,
              today: value(today, today + day),
              yesterday: value(today - day, today),
              weekTotal: value(week, today + day),
              prevWeekTotal: value(week - 7 * day, week),
            }
          })
          const weekSeries = [
            'Mon',
            'Tue',
            'Wed',
            'Thu',
            'Fri',
            'Sat',
            'Sun',
          ].map((label, i) => ({
            label,
            current: minutes(focus[week + i * day] || 0),
            previous: minutes(focus[week + (i - 7) * day] || 0),
          }))
          const hourlyHeatmap = series(168, (i) => ({
            date: date(week + i * hour),
            hour: i % 24,
            minutes: (hours[week + i * hour] || 0) / 60000,
          }))
          const daySeries = series(8, (i) => {
            const bucket = (d: number) =>
              minutes(sum(series(3, (j) => hours[d + (3 * i + j) * hour] || 0)))
            return {
              label: String((3 * i) % 12 || 12) + (i < 4 ? 'a' : 'p'),
              current: bucket(today),
              previous: bucket(today - day),
            }
          })
          return ok(c, {
            generatedAt: now,
            metrics,
            weekSeries,
            hourlyHeatmap,
            daySeries,
            heatmap,
            activity: await activity(c, now),
          })
        }
        const current = date(today).slice(0, 7),
          raw = c.req.query('month') || '',
          month =
            /^\d{4}-(0[1-9]|1[012])$/.test(raw) && raw <= current
              ? raw
              : current
        const start = Date.parse(month + '-01'),
          y = Number(month.slice(0, 4)),
          m = Number(month.slice(5)),
          end = Date.UTC(y, m, 1)
        const days = series((end - start) / day, (i) => {
          const k = start + i * day
          return {
            date: date(k),
            completed: k <= today ? completed[k] || 0 : 0,
            focusMinutes: k <= today ? minutes(focus[k] || 0) : 0,
          }
        })
        const totalCompleted = sum(days.map((d) => d.completed)),
          elapsed = Math.min(days.length, (today - start) / day + 1)
        const summary = (
          days: { date: string; minutes: number }[],
          prevTotalMinutes: number,
        ) => {
          const totalMinutes = sum(days.map((d) => d.minutes))
          return {
            days,
            totalMinutes,
            prevTotalMinutes,
            delta: delta(totalMinutes, prevTotalMinutes),
          }
        }
        const monthFocus = summary(
          days.map((d) => ({ date: d.date, minutes: d.focusMinutes })),
          minutes(range(focus, Date.UTC(y, m - 2, 1), start)),
        )
        const focus30 = summary(
          series(30, (i) => {
            const k = today + (i - 29) * day
            return { date: date(k), minutes: minutes(focus[k] || 0) }
          }),
          minutes(range(focus, today - 59 * day, today - 29 * day)),
        )
        const total = sum(Object.values(focus).map(minutes)),
          totalFocusHours = Math.floor(total / 60)
        if (totalFocusHours !== user.totalFocusHours)
          await db.one(
            'update users set "totalFocusHours"=$2,"updatedAt"=now() where id=$1',
            user.id,
            totalFocusHours,
          )
        const achievements = tiers.map((t) => ({
          ...t,
          unlocked: total >= t.requiredHours * 60,
          progress: Math.min(
            100,
            Math.round((total * 100) / (t.requiredHours * 60)),
          ),
        }))
        const projects = await db.all(
          `select w.id,w.name,w.tint,w.icon,count(t.id)::int total,(count(t.id) filter(where t.status='COMPLETED'))::int done from workspaces w left join tasks t on t."workspaceId"=w.id and t."userId"=$1 where w."userId"=$1 group by w.id order by w."updatedAt" desc`,
          user.id,
        )
        for (const p of projects)
          p.status = !p.total
            ? 'Planning'
            : p.done === p.total
              ? 'Done'
              : 'In progress'
        let bestDay: { date: string; count: number } | null = null,
          longestStreak = 0,
          currentStreak = 0,
          run = 0,
          prev = 0
        for (const k of Object.keys(completed)
          .map(Number)
          .sort((a, b) => a - b)) {
          if (!bestDay || completed[k] > bestDay.count)
            bestDay = { date: date(k), count: completed[k] }
          run = prev === k - day ? run + 1 : 1
          prev = k
          longestStreak = Math.max(run, longestStreak)
        }
        for (
          let k = completed[today] ? today : today - day;
          completed[k];
          k -= day
        )
          currentStreak++
        return ok(c, {
          generatedAt: now,
          stats: {
            totalCompleted: sum(Object.values(completed)),
            bestDay,
            longestSessionSeconds,
            currentStreak,
            longestStreak,
          },
          heatmap,
          monthly: {
            month,
            days,
            totalCompleted,
            avgTasksPerDay: Math.round((totalCompleted * 10) / elapsed) / 10,
          },
          focus30,
          focusMonth: {
            ...monthFocus,
            month,
            avgMinutesPerDay: Math.round(monthFocus.totalMinutes / elapsed),
          },
          projects,
          achievements,
          currentAchievement:
            achievements.filter((a) => a.unlocked).at(-1) || null,
          totalFocusHours,
          pfpFrame: user.pfpFrame,
        })
      },
    )
}
