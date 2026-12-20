import { type App, type C, type Row, id, fail, ok, publicUser } from './core'
const roles = ['USER', 'ADMIN', 'MODERATOR']
function admin(c: C) {
  if (c.var.user.role !== 'ADMIN') fail(403, 'Insufficient permissions')
}
function access(c: C, uid: string) {
  if (c.var.user.id !== uid && c.var.user.role !== 'ADMIN')
    fail(403, 'Access denied')
}
const number = (s: string | undefined, fallback: number, max: number) =>
  Number.isInteger(Number(s)) && Number(s) > 0
    ? Math.min(Number(s), max)
    : fallback
export function users(app: App) {
  app.get('/api/users', async (c) => {
    admin(c)
    const q = c.req.query(),
      page = number(q.page, 1, 2147483647),
      limit = number(q.limit, 10, 100)
    const args = [
      q.search || '',
      q.role || '',
      q.provider || '',
      q.verified === undefined ? null : q.verified === 'true',
    ]
    const where = ` from users where (strpos(lower("firstName"),lower($1))>0 or strpos(lower("lastName"),lower($1))>0 or strpos(lower(email),lower($1))>0) and ($2='' or role::text=$2) and ($3='' or provider::text=$3) and ($4::boolean is null or "isEmailVerified"=$4)`
    const { count } = await c.var.db.one(
      'select count(*)::int' + where,
      ...args,
    )
    const users = await c.var.db.all(
      'select id,email,"firstName","lastName",role,provider,"isEmailVerified","isActive",avatar,"lastLoginAt","createdAt","updatedAt"' +
        where +
        ' order by "createdAt" desc limit $5 offset $6',
      ...args,
      limit,
      (page - 1) * limit,
    )
    return ok(c, {
      users,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(count / limit),
        totalCount: count,
        limit,
      },
    })
  })
  app.get('/api/users/stats', async (c) => {
    admin(c)
    const totals = await c.var.db.one(
      `select count(*)::int "totalUsers",(count(*) filter(where "isActive"))::int "activeUsers",(count(*) filter(where "isEmailVerified"))::int "verifiedUsers",(count(*) filter(where "createdAt">=now()-interval '7 days'))::int "recentUsers" from users`,
    )
    return ok(c, {
      ...totals,
      breakdown: await c.var.db.all(
        'select count(*)::int "_count",role,provider,"isEmailVerified","isActive" from users group by role,provider,"isEmailVerified","isActive"',
      ),
    })
  })
  app.get('/api/users/:id', async (c) => {
    const uid = c.req.param('id')
    access(c, uid)
    const row = await c.var.db.one('select * from users where id=$1', uid)
    if (!row) fail(404, 'User not found')
    const { count } = await c.var.db.one(
      'select count(*)::int from refresh_tokens where "userId"=$1',
      uid,
    )
    return ok(c, {
      user: { ...publicUser(row), _count: { refreshTokens: count } },
      activeDevices: count,
    })
  })
  app.delete('/api/users/:id', async (c) => {
    const uid = c.req.param('id')
    access(c, uid)
    if (c.var.user.role === 'ADMIN' && uid === c.var.user.id)
      fail(400, 'You cannot delete your own admin account')
    if (
      !(await c.var.db.one('delete from users where id=$1 returning id', uid))
    )
      fail(404, 'User not found')
    return ok(c, undefined, 'User deleted successfully')
  })
  app.put('/api/users/:id', async (c) => {
    const uid = c.req.param('id')
    access(c, uid)
    const { db, user, body: b } = c.var,
      isAdmin = user.role === 'ADMIN'
    const row = await db.one('select * from users where id=$1 for update', uid)
    if (!row) fail(404, 'User not found')
    const changes: Row = {}
    for (const k of ['firstName', 'lastName', 'email'])
      if (typeof b[k] === 'string' && b[k]) changes[k] = b[k]
    if (isAdmin) {
      if (b.role) {
        if (!roles.includes(b.role)) fail(400, 'Invalid role')
        changes.role = b.role
      }
      if ('isActive' in b) {
        if (typeof b.isActive !== 'boolean')
          fail(400, 'isActive must be a boolean')
        if (!b.isActive && uid === user.id)
          fail(400, 'You cannot deactivate your own account')
        changes.isActive = b.isActive
      }
    } else {
      if (typeof b.pfpFrame === 'string') changes.pfpFrame = b.pfpFrame
      if (changes.email && changes.email !== row.email)
        Object.assign(changes, {
          isEmailVerified: false,
          emailVerificationToken: (id() + id()).replaceAll('-', ''),
          emailVerifiedAt: null,
        })
    }
    const sets = Object.keys(changes)
      .map((k, i) => ',"' + k + '"=$' + (i + 2))
      .join('')
    const updated = await db
      .one(
        'update users set "updatedAt"=now()' +
          sets +
          ' where id=$1 returning *',
        uid,
        ...Object.values(changes),
      )
      .catch((e) => {
        if (e.code === '23505') fail(400, 'Email already in use')
        throw e
      })
    return ok(c, { user: publicUser(updated) }, 'User updated successfully')
  })
  for (const action of ['activate', 'deactivate', 'role'])
    app.patch('/api/users/:id/' + action, async (c) => {
      admin(c)
      const uid = c.req.param('id'),
        role = c.var.body.role
      if (uid === c.var.user.id && action !== 'activate')
        fail(
          400,
          action === 'role'
            ? 'You cannot change your own role'
            : 'You cannot deactivate your own account',
        )
      if (action === 'role' && !roles.includes(role)) fail(400, 'Invalid role')
      const row = await c.var.db.one(
        'update users set "updatedAt"=now(),' +
          (action === 'role' ? 'role' : '"isActive"') +
          '=$2 where id=$1 returning *',
        uid,
        action === 'role' ? role : action === 'activate',
      )
      if (!row) fail(404, 'User not found')
      if (action === 'deactivate')
        await c.var.db.one('delete from refresh_tokens where "userId"=$1', uid)
      return ok(
        c,
        { user: publicUser(row) },
        'User ' +
          (action === 'role' ? 'role updated' : action + 'd') +
          ' successfully',
      )
    })
}
