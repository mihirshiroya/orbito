import { matchedRoutes } from 'hono/route'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { secureHeaders } from 'hono/secure-headers'
import { getCookie } from 'hono/cookie'
import { jwtVerify } from 'jose'
import {
  DB,
  Failure,
  connect,
  fail,
  type Schema,
  type Env,
  type Connection,
} from './core'
import { users } from './users'
export { Limits } from './limits'
import { auth } from './auth'
import { notes } from './notes'
import { preferences } from './preferences'
import { active, board } from './board'
import { analytics } from './analytics'
export { Timers } from './timer'
import { timer, signalTimer } from './timer'

const open = new Set(
  'register login logout refresh-token verify-email forgot-password reset-password google/register-login'
    .split(' ')
    .map((k) => '/api/auth/' + k),
)
export function createApp(factory: (env: Env) => Connection = connect) {
  const app = new Hono<Schema>({ strict: false })
  app.use(
    secureHeaders(),
    bodyLimit({
      maxSize: 10 * 1024 * 1024,
      onError: (c) =>
        c.json({ success: false, message: 'request entity too large' }, 413),
    }),
  )
  app.use(async (c, next) => {
    const origin = c.req.header('Origin')
    c.header('Vary', 'Origin')
    if (origin) {
      if (
        ![
          c.env.CLIENT_URL,
          'http://localhost:3000',
          'http://localhost:3001',
          'http://127.0.0.1:3000',
          ...(c.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()),
        ].includes(origin)
      )
        return c.json({ success: false, message: 'CORS policy violation' }, 403)
      c.header('Access-Control-Allow-Origin', origin)
    }
    c.header('Access-Control-Allow-Credentials', 'true')
    if (
      c.req.method === 'OPTIONS' &&
      c.req.header('Access-Control-Request-Method')
    ) {
      c.header(
        'Access-Control-Allow-Methods',
        'GET,POST,PUT,DELETE,PATCH,OPTIONS',
      )
      c.header(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,X-Requested-With',
      )
      return c.body(null, 204)
    }
    await next()
  })
  app.get('/', (c) =>
    c.json({
      success: true,
      message: 'Welcome to the Authentication API',
      version: '1.0.0',
      documentation: '/api/docs',
    }),
  )
  app.get('/health', (c) =>
    c.json({
      success: true,
      message: 'Server is running',
      timestamp: new Date().toISOString(),
      environment: c.env.NODE_ENV,
    }),
  )
  app.get('/health/ready', async (c) => {
    const conn = factory(c.env)
    try {
      await conn.connect()
      await conn.query('SELECT 1', [])
      return c.json({ success: true, database: true, cache: false })
    } catch {
      return c.json({ success: false, database: false, cache: false }, 503)
    } finally {
      await conn.end().catch(() => {})
    }
  })
  app.onError((e, c) => {
    const err =
      e instanceof Failure ? e : new Failure(500, 'Internal server error')
    if (err.status === 500)
      console.error(e.name, (e as any).code || 'API failure')
    const task =
      !c.req.path.endsWith('/day/habits') &&
      /^\/api\/(tasks|timer)(\/|$)/.test(c.req.path) &&
      ![401, 403, 429].includes(err.status)
    return c.json(
      task
        ? { error: err.message }
        : { success: false, message: err.message, errors: err.errors },
      err.status as 400,
    )
  })
  function missing(c: import('./core').C) {
    const url = new URL(c.req.url),
      path = url.pathname + url.search
    const allowed = app.routes.some(
      (route) =>
        route.method !== 'ALL' &&
        new RegExp('^' + route.path.replace(/:\w+/g, '[^/]+') + '/?$').test(
          url.pathname,
        ),
    )
    return c.json(
      {
        success: false,
        message: allowed ? 'Method not allowed' : 'Route not found',
        path,
      },
      allowed ? 405 : 404,
    )
  }
  app.notFound(missing)
  app.use('/api/*', async (c, next) => {
    if (!matchedRoutes(c).some((route) => route.method !== 'ALL'))
      return missing(c)

    const path = c.req.path.replace(/\/$/, '')
    const oauth =
      c.req.method === 'GET' &&
      ['/api/auth/google', '/api/auth/google/callback'].includes(path)
    const write = c.req.method !== 'GET' || oauth
    if (
      !c.env.JWT_SECRET ||
      !c.env.JWT_REFRESH_SECRET ||
      c.env.JWT_SECRET === c.env.JWT_REFRESH_SECRET
    )
      fail(500, 'Invalid server configuration')
    const bucket =
      /^\/api\/auth\/(register|login|forgot-password|reset-password|google\/register-login)$/.test(
        path,
      )
        ? 'auth'
        : /^\/api\/(users|notes)(\/|$)/.test(path)
          ? 'general'
          : path.startsWith('/api/auth/')
            ? ''
            : 'tasks'
    if (bucket && c.env.LIMITS) {
      const limiter = c.env.LIMITS.getByName(
        bucket + ':' + (c.req.header('CF-Connecting-IP') || 'local'),
      )
      const response = await limiter.fetch('https://limit/' + bucket)
      if (response.status === 429)
        fail(
          429,
          bucket === 'auth'
            ? 'Too many authentication attempts, please try again later'
            : 'Too many requests, please try again later',
        )
    }
    let uid = ''
    if (!oauth && !(open.has(path) && c.req.method === 'POST')) {
      const token =
        c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1] ||
        getCookie(c, 'accessToken')
      if (!token) fail(401, 'Access token required')
      try {
        const { payload } = await jwtVerify(
          token,
          new TextEncoder().encode(c.env.JWT_SECRET),
          { algorithms: ['HS256', 'HS384', 'HS512'] },
        )
        if (typeof payload.id !== 'string' || !payload.id) throw Error()
        uid = payload.id
      } catch (e) {
        fail(
          401,
          (e as any).code === 'ERR_JWT_EXPIRED'
            ? 'Token expired'
            : 'Invalid token',
        )
      }
    }
    const media =
      c.req.header('content-type')?.split(';')[0].trim().toLowerCase() || ''
    let body = {}
    if (
      write &&
      (media === 'application/json' ||
        media.endsWith('+json') ||
        media === 'application/x-www-form-urlencoded')
    ) {
      const raw = (await c.req.text()).trim()
      if (media === 'application/x-www-form-urlencoded')
        body = Object.fromEntries(new URLSearchParams(raw))
      else if (raw) {
        try {
          body = JSON.parse(raw)
        } catch {
          return c.json(
            { success: false, message: 'Invalid JSON payload' },
            400,
          )
        }
        if (!body || typeof body !== 'object')
          return c.json(
            { success: false, message: 'Invalid JSON payload' },
            400,
          )
      }
    }
    c.set('body', Array.isArray(body) ? {} : body)
    c.set('after', [])
    const conn = factory(c.env),
      db = new DB(conn)
    c.set('db', db)
    try {
      await conn.connect()
      if (
        uid &&
        /^\/api\/(tasks|timer|analytics|workspaces)(\/|$)/.test(path)
      ) {
        await db.one('select orbito_expire_timer($1)', uid)
      }
      if (write) await db.one('BEGIN')
      if (uid) {
        if (write)
          await db.one(
            'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
            uid,
          )
        const user = await db.one(
          'SELECT * FROM users WHERE id=$1' + (write ? ' FOR UPDATE' : ''),
          uid,
        )
        if (!user) fail(401, 'User not found')
        if (!user.isActive) fail(401, 'Account is deactivated')
        c.set('user', user)
        if (write && /^\/api\/(tasks|timer|workspaces)\//.test(path)) {
          const {
            expectedSessionId,
            expectedCommittedSeconds,
            expectedTimerTaskVersion,
          } = c.var.body
          if (
            c.var.body.expectedDayVersion !== undefined &&
            c.var.body.expectedDayVersion !== user.dayVersion
          )
            fail(
              409,
              'Day changed on another device. Refresh before trying again.',
            )
          const conflict = () =>
            fail(
              409,
              'Timer changed on another device. Refresh before trying again.',
            )
          if (
            expectedSessionId !== undefined ||
            expectedCommittedSeconds !== undefined
          ) {
            const running = await active(db, uid)
            if (
              (expectedSessionId !== undefined &&
                expectedSessionId !== (running?.id ?? '')) ||
              (expectedCommittedSeconds !== undefined &&
                expectedCommittedSeconds !== (running?.durationSeconds ?? 0))
            )
              conflict()
          }
          if (expectedTimerTaskVersion !== undefined) {
            const target = await db.one(
              'select "updatedAt" from tasks where id=$1 and "userId"=$2',
              path.startsWith('/api/timer/')
                ? c.var.body.taskId
                : decodeURIComponent(path.split('/')[3]),
              uid,
            )
            if (!target || +target.updatedAt !== expectedTimerTaskVersion)
              conflict()
          }
        }
      }
      await next()
      if (write)
        await db.one(
          c.error ||
            c.res.status >= 400 ||
            (oauth && c.res.headers.get('Location')?.includes('/auth/error'))
            ? 'ROLLBACK'
            : 'COMMIT',
        )
      if (
        !c.error &&
        c.res.ok &&
        uid &&
        write &&
        /^\/api\/(tasks|timer|workspaces)(\/|$)/.test(path)
      ) {
        await signalTimer(c.env, uid, factory).catch(() =>
          console.error('Timer notification failed'),
        )
      }
      if (!c.error && c.res.ok)
        for (const work of c.var.after) {
          const delivery = work().catch(() =>
            console.error('Email delivery failed'),
          )
          try {
            c.executionCtx.waitUntil(delivery)
          } catch {
            await delivery
          }
        }
    } finally {
      await conn.end()
    }
  })
  auth(app)
  users(app)
  notes(app)
  preferences(app)
  board(app)
  analytics(app)
  timer(app, factory)
  return app
}
export default createApp()
