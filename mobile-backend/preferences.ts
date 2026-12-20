import { type App, type Row, clean, day, date, offset, fail } from './core'
const fields =
  'name occupation interests shortGoal shortDate longGoal longDate career financial learning personal milestones weekdayWake weekdaySleep weekdayWork weekdayStudy weekendWake weekendSleep weekendWork weekendStudy habits build reduce commitments skills acquire courses resources personality assistance reminders accountability reminderMinutes'.split(
    ' ',
  )
const goals = 'shortGoal longGoal career financial learning personal'.split(' ')
const skills = ['skills', 'acquire', 'courses']
const valid = (v: unknown) =>
  typeof v === 'string' && [...v].length <= 1500 && !v.includes('\0')
function normalize(k: string, v: any) {
  if (typeof v === 'string') {
    if (k === 'reminderMinutes' && !['5', '10', '15', '30'].includes(v))
      fail(400, 'Invalid reminder interval')
    if (!valid(v) || !fields.includes(k)) fail(400, 'Invalid preference field')
    return v.trim()
  }
  const invalid = () => fail(400, 'Invalid preference list')
  if (
    ![
      ...goals,
      ...skills,
      'interests',
      'habits',
      'build',
      'reduce',
      'commitments',
      'resources',
    ].includes(k) ||
    !Array.isArray(v) ||
    (k !== 'habits' && v.length > 100)
  )
    invalid()
  return v.map((item: Row) => {
    if (!clean(item?.name) || !valid(clean(item.name))) invalid()
    const { date: d, progress, completed, resources: r } = item
    if (
      ((completed || d) && !goals.includes(k)) ||
      (completed != null && typeof completed !== 'boolean')
    )
      invalid()
    if (
      d &&
      (!/^\d{4}-\d\d-\d\d$/.test(d) ||
        !Number.isFinite(Date.parse(d)) ||
        date(Date.parse(d)) !== d)
    )
      invalid()
    if (
      progress != null &&
      (!skills.includes(k) ||
        !Number.isInteger(progress) ||
        progress < 0 ||
        progress > 100)
    )
      invalid()
    if (
      r != null &&
      (!Array.isArray(r) ||
        r.length > 100 ||
        (r.length && !skills.includes(k)) ||
        r.some((s: any) => !valid(s) || !clean(s)))
    )
      invalid()
    return {
      name: clean(item.name),
      date: d || undefined,
      progress: progress ?? undefined,
      completed: completed || undefined,
      resources: r?.length ? r : undefined,
    }
  })
}
export function review(fields: Row, today: string, selected: string[] = []) {
  const previous = fields._habitReview?.progress || {},
    progress: Row = {},
    patch: Row = { _habitReview: { day: today, progress } },
    habits: Row[] = [],
    streaks: Row = {}
  const existing: Row[] = [],
    promoted: Row[] = []
  const yesterday = date(Date.parse(today) - day)
  for (const group of ['habits', 'build', 'reduce']) {
    const raw = fields[group],
      list: Row[] =
        typeof raw === 'string'
          ? raw
              .split('\n')
              .map(clean)
              .filter(Boolean)
              .map((name) => ({ name }))
          : raw || []
    const kept: Row[] = [],
      seen = new Map<string, number>()
    for (const item of list) {
      const name = item.name,
        n = (seen.get(name) || 0) + 1
      seen.set(name, n)
      const id = group + ':' + n + ':' + name
      let { last = '', count = 0 } = previous[id] || {}
      if (last !== today && last !== yesterday) {
        last = ''
        count = 0
      }
      if (selected.includes(id) && last !== today) {
        last = today
        count++
      }
      if (count >= 21 && group !== 'habits') {
        if (group === 'build') promoted.push(item)
        continue
      }
      kept.push(item)
      progress[id] = { last, count }
      habits.push({ id, group, name, checked: last === today, count })
      ;(streaks[group] ??= []).push(count)
    }
    if (group === 'habits') existing.push(...kept)
    if (kept.length !== list.length) patch[group] = kept
  }
  for (const item of promoted) {
    existing.push(item)
    progress[
      'habits:' +
        existing.filter((i) => i.name === item.name).length +
        ':' +
        item.name
    ] = { last: today, count: 21 }
    patch.habits = existing
  }
  return { habits, patch, streaks }
}
export function preferences(app: App) {
  app.on(['GET', 'PATCH'], '/api/preferences', async (c) => {
    const { user, body: b, db } = c.var
    c.header('Cache-Control', 'no-store')
    const { _expected = {}, ...changed } = b,
      patch: Row = Object.create(null)
    if (!_expected || typeof _expected !== 'object' || Array.isArray(_expected))
      fail(400, 'Invalid preference precondition')
    for (const [k, v] of Object.entries(changed))
      if (k !== 'onboardingComplete' || v !== true) patch[k] = normalize(k, v)
    if (Object.keys(_expected).some((k) => !(k in patch)))
      fail(400, 'Expected values must refer to changed preferences')
    const finish = b.onboardingComplete === true
    const row =
      c.req.method === 'GET'
        ? user
        : await db.one(
            `update users set preferences=preferences||$2::jsonb,"onboardingComplete"="onboardingComplete" or $3 where id=$1 and not exists(select 1 from jsonb_each($4::jsonb) e where coalesce(preferences->e.key,'null'::jsonb) is distinct from e.value) returning preferences,"onboardingComplete"`,
            user.id,
            JSON.stringify(patch),
            finish,
            JSON.stringify(_expected),
          )
    if (!row)
      fail(
        409,
        'Preferences changed on another device. Reopen preferences and try again.',
      )
    const { _habitReview, ...fields } = row.preferences
    return c.json({
      conditionalUpdates: true,
      fields,
      habitStreaks: review(row.preferences, date(Date.now() - offset(c)))
        .streaks,
      onboardingComplete: row.onboardingComplete,
      firstCompletion: finish && !user.onboardingComplete,
    })
  })
  app.post('/api/tasks/day/habits', async (c) => {
    const { user, body: b, db } = c.var
    if (
      !clean(b.day) ||
      !Array.isArray(b.checked) ||
      b.checked.some((s: unknown) => typeof s !== 'string')
    )
      fail(400, 'Invalid habit review')
    if (b.day !== user.preferences._habitReview?.day)
      fail(409, 'A newer day has ended')
    await db.one(
      'update users set preferences=preferences||$2::jsonb where id=$1',
      user.id,
      JSON.stringify(review(user.preferences, b.day, b.checked).patch),
    )
    return c.json({ success: true })
  })
}
