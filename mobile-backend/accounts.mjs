import assert from 'node:assert/strict'
import { Client } from 'pg'
import { createApp } from './worker.ts'

export async function accounts(env, messages) {
  const client = () => new Client({ connectionString: env.DATABASE_URL })
  const app = createApp(client)
  async function call(
    path,
    body,
    accessToken,
    status = 200,
    method = body ? 'POST' : 'GET',
  ) {
    const response = await app.request(
      '/api/' + path,
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      env,
    )
    assert.equal(
      response.status,
      status,
      method + ' ' + path + ' returned ' + response.status,
    )
    return (await response.json()).data
  }
  async function register() {
    const email = crypto.randomUUID() + '@example.com'
    return call(
      'auth/register',
      {
        email,
        password: crypto.randomUUID(),
        firstName: 'Mobile',
        lastName: 'Tester',
      },
      null,
      201,
    )
  }
  const a = await register(),
    b = await register(),
    access = a.tokens.accessToken
  assert(!('password' in a.user))
  assert(!('emailVerificationToken' in a.user))
  await call('users/stats', null, access, 403)
  await call('users/' + b.user.id, null, access, 403)
  await call(
    'users/' + b.user.id + '/role',
    { role: 'ADMIN' },
    access,
    403,
    'PATCH',
  )
  const db = client()
  await db.connect()
  try {
    await db.query("update users set role='ADMIN' where id=$1", [b.user.id])
    const admin = b.tokens.accessToken
    const stats = await call('users/stats', null, admin)
    assert(stats.totalUsers >= 2)
    const list = await call(
      'users?search=' + encodeURIComponent(a.user.email),
      null,
      admin,
    )
    assert.equal(list.pagination.totalCount, 1)
    await call('users/' + b.user.id + '/deactivate', {}, admin, 400, 'PATCH')
    const getToken = (kind) => {
      const msg = messages.find(
        (m) => m.to === a.user.email && m.text.includes('/' + kind + '?token='),
      )
      assert(msg, 'missing ' + kind + ' email')
      return new URL(msg.text.split('\n')[1]).searchParams.get('token')
    }
    const verify = { token: getToken('verify-email') }
    for (let i = 0; i < 2; i++)
      assert((await call('auth/verify-email', verify)).user.isEmailVerified)
    const rotate = () =>
      app.request(
        '/api/auth/refresh-token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: a.tokens.refreshToken }),
        },
        env,
      )
    const outcomes = await Promise.all([rotate(), rotate()])
    assert.deepEqual(outcomes.map((r) => r.status).sort(), [200, 401])
    const {
      data: { tokens },
    } = await outcomes.find((r) => r.ok).json()
    await call('auth/forgot-password', { email: a.user.email })
    const reset = {
      token: getToken('reset-password'),
      password: crypto.randomUUID(),
    }
    await call('auth/reset-password', reset)
    await call('auth/reset-password', reset, null, 400)
    await call(
      'auth/refresh-token',
      { refreshToken: tokens.refreshToken },
      null,
      401,
    )
    await call('auth/login', { email: a.user.email, password: reset.password })
    await call('users/' + a.user.id + '/deactivate', {}, admin, 200, 'PATCH')
    await call('auth/profile', null, access, 401)
    await call('users/' + a.user.id + '/activate', {}, admin, 200, 'PATCH')
    await call('users/' + a.user.id, null, admin, 200, 'DELETE')
    console.log(
      'Account permissions, verification, reset and concurrent token rotation passed',
    )
  } finally {
    await db.query('delete from users where id=any($1::text[])', [
      [a.user.id, b.user.id],
    ])
    await db.end()
  }
}
