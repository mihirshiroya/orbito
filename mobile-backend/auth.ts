import { normalizeEmail } from './email'
import { SignJWT, jwtVerify, createRemoteJWKSet } from 'jose'
import { hash, compare } from 'bcryptjs'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import {
  type App,
  type C,
  type Row,
  clean,
  Failure,
  fail,
  ok,
  id,
  publicUser,
} from './core'
const key = (s: string) => new TextEncoder().encode(s)
const token = () => (id() + id()).replaceAll('-', '')
const googleKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'),
)
function validate(b: Row, mode: string) {
  const errors: Row[] = []
  const add = (field: string, message: string) =>
    errors.push({ field, message, value: b[field] })
  if (mode !== 'profile' || 'email' in b) {
    const email = normalizeEmail(b.email)
    if (!email) add('email', 'Please provide a valid email address')
    else b.email = email
  }
  if (mode === 'profile' && 'pfpFrame' in b) {
    if (typeof b.pfpFrame !== 'string') add('pfpFrame', 'Invalid value')
    else b.pfpFrame = b.pfpFrame.trim()
  }
  if (
    mode === 'register' &&
    (typeof b.password !== 'string' || [...b.password].length < 8)
  )
    add('password', 'Password must be at least 8 characters long')
  if (mode === 'login' && !b.password) add('password', 'Password is required')
  if (mode === 'profile' || mode === 'register')
    for (const [k, label] of [
      ['firstName', 'First name'],
      ['lastName', 'Last name'],
    ]) {
      if (mode === 'profile' && !(k in b)) continue
      const v = clean(b[k])
      if (k in b) b[k] = v
      if (v.length < 2 || v.length > 50)
        add(k, label + ' must be between 2 and 50 characters')
      if (!/^[a-zA-Z\s]+$/.test(v))
        add(k, label + ' can only contain letters and spaces')
    }
  if (errors.length) throw new Failure(400, 'Validation failed', errors)
}
function send(
  c: C,
  to: string,
  kind: 'verify-email' | 'reset-password',
  t: string,
) {
  const { CLIENT_URL, RESEND_API_KEY, EMAIL_FROM } = c.env
  c.var.after.push(async () => {
    if (!RESEND_API_KEY || !EMAIL_FROM || !CLIENT_URL) throw Error()
    const subject =
      kind === 'verify-email'
        ? 'Verify Your Email Address'
        : 'Reset Your Password'
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + RESEND_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to,
        subject,
        text: t
          ? subject + '\n' + CLIENT_URL + '/' + kind + '?token=' + t
          : subject,
      }),
    })
    if (!r.ok) throw Error()
  })
}
async function issue(c: C, u: Row) {
  const { id: uid, email, provider, role, isEmailVerified } = u
  const sign = () =>
    new SignJWT({ id: uid, email, provider, role, isEmailVerified })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuedAt()
  const accessToken = await sign()
    .setExpirationTime(c.env.JWT_EXPIRE || '15m')
    .sign(key(c.env.JWT_SECRET))
  const refreshToken = await sign()
    .setJti(id().replaceAll('-', ''))
    .setExpirationTime(c.env.JWT_REFRESH_EXPIRE || '7d')
    .sign(key(c.env.JWT_REFRESH_SECRET))
  await c.var.db.one(
    `insert into refresh_tokens(id,token,"userId","expiresAt") values($1,$2,$3,now()+interval '7 days')`,
    id(),
    refreshToken,
    uid,
  )
  const options = {
    path: '/',
    httpOnly: true,
    secure: c.env.NODE_ENV === 'production',
  }
  setCookie(c, 'accessToken', accessToken, { ...options, maxAge: 900 })
  setCookie(c, 'refreshToken', refreshToken, { ...options, maxAge: 604800 })
  return { accessToken, refreshToken }
}
async function identity(c: C, link: boolean) {
  const { googleToken, googleId, googleEmail, email } = c.var.body
  if (!googleToken || !googleId || (!link && !email))
    fail(
      400,
      link
        ? 'Google ID token required'
        : 'Google authentication data is required',
    )
  try {
    if (typeof googleToken !== 'string') throw Error()
    if (googleToken.split('.').length !== 3) {
      if (link) throw Error()
      const info = await fetch(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        { headers: { Authorization: 'Bearer ' + googleToken } },
      )
      if (!info.ok) throw Error()
      const profile = await info.json<Row>()
      if (
        !profile.email ||
        profile.email_verified !== true ||
        profile.sub !== googleId ||
        profile.email.toLowerCase() !== email.toLowerCase()
      )
        throw Error()
      return
    }
    if (!c.env.GOOGLE_CLIENT_ID) throw Error()
    const { payload: p } = await jwtVerify(googleToken, googleKeys, {
      issuer: ['accounts.google.com', 'https://accounts.google.com'],
      audience: c.env.GOOGLE_CLIENT_ID,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'sub', 'email'],
    })
    if (
      p.sub !== googleId ||
      p.email_verified !== true ||
      String(p.email).toLowerCase() !==
        (link ? googleEmail : email).toLowerCase()
    )
      throw Error()
  } catch {
    fail(
      link ? 403 : 401,
      link
        ? 'Google identity could not be verified'
        : 'Invalid Google credentials',
    )
  }
}
export function auth(app: App) {
  const base = '/api/auth/'
  for (const callback of [false, true])
    app.get(base + (callback ? 'google/callback' : 'google'), async (c) => {
      const {
        GOOGLE_CLIENT_ID: client_id,
        GOOGLE_CLIENT_SECRET: client_secret,
        GOOGLE_CALLBACK_URL: redirect_uri,
        CLIENT_URL: client,
      } = c.env
      const error = () =>
        c.redirect((client || '') + '/auth/error?message=Authentication+failed')
      if (!client_id || !client_secret || !redirect_uri || !client)
        return error()
      const path = '/api/auth/google'
      if (!callback) {
        const state = id().replaceAll('-', '')
        setCookie(c, 'oauth_state', state, {
          httpOnly: true,
          maxAge: 600,
          sameSite: 'Lax',
          secure: c.env.NODE_ENV === 'production',
          path,
        })
        return c.redirect(
          'https://accounts.google.com/o/oauth2/auth?' +
            new URLSearchParams({
              client_id,
              redirect_uri,
              response_type: 'code',
              scope: 'profile email',
              state,
            }),
        )
      }
      const { code, state, error: problem } = c.req.query()
      deleteCookie(c, 'oauth_state', { path })
      if (!code || !state || problem || state !== getCookie(c, 'oauth_state'))
        return error()
      try {
        const exchange = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          body: new URLSearchParams({
            client_id,
            client_secret,
            redirect_uri,
            code,
            grant_type: 'authorization_code',
          }),
        })
        if (!exchange.ok) return error()
        const { access_token } = await exchange.json<Row>()
        const res = await fetch(
          'https://www.googleapis.com/oauth2/v3/userinfo',
          { headers: { Authorization: 'Bearer ' + access_token } },
        )
        if (!res.ok) return error()
        const p = await res.json<Row>()
        if (!p.sub || !p.email || !p.email_verified) return error()
        const db = c.var.db
        let user = await db.one(
          'select * from users where "googleId"=$1 or email=$2 order by ("googleId"=$1) desc nulls last limit 1 for update',
          p.sub,
          p.email,
        )
        if (user) {
          if (!user.isActive || (user.googleId && user.googleId !== p.sub))
            return error()
          user = await db.one(
            `update users set provider=case when "googleId" is null then 'GOOGLE' else provider end,"googleId"=$2,avatar=coalesce($3,avatar),"isEmailVerified"=true,"emailVerifiedAt"=coalesce("emailVerifiedAt",now()),"lastLoginAt"=now(),"updatedAt"=now() where id=$1 returning *`,
            user.id,
            p.sub,
            p.picture || null,
          )
        } else
          user = await db.one(
            `insert into users(id,email,"googleId","firstName","lastName",provider,"isEmailVerified","emailVerifiedAt","lastLoginAt","updatedAt",avatar) values($1,$2,$3,$4,$5,'GOOGLE',true,now(),now(),now(),$6) returning *`,
            id(),
            p.email,
            p.sub,
            p.given_name || '',
            p.family_name || '',
            p.picture || null,
          )
        await issue(c, user)
        return c.redirect(client + '/auth/success')
      } catch {
        return error()
      }
    })
  const rounds = (c: C) => {
    const n = Number(c.env.BCRYPT_ROUNDS)
    return Number.isInteger(n) && n >= 4 && n <= 31 ? n : 12
  }
  for (const action of ['login', 'register', 'google/register-login'])
    app.post(base + action, async (c) => {
      const { body: b, db } = c.var,
        google = action.startsWith('google')
      if (google) await identity(c, false)
      else validate(b, action)
      let user = google
        ? await db.one(
            'select * from users where "googleId"=$1 for update',
            b.googleId,
          )
        : null
      user ??= await db.one(
        'select * from users where email=$1 for update',
        b.email,
      )
      const fresh = !user
      if (user && action === 'register')
        fail(400, 'User already exists with this email')
      if (user && !user.isActive) fail(400, 'Account is deactivated')
      if (action === 'login') {
        if (!user) fail(400, 'Invalid credentials')
        if (!user.password && user.provider === 'GOOGLE')
          fail(400, 'Please sign in with Google')
        if (
          !user.password ||
          typeof b.password !== 'string' ||
          !(await compare(b.password, user.password))
        )
          fail(400, 'Invalid credentials')
      }
      if (fresh) {
        const t = google ? null : token()
        user = await db.one(
          `insert into users(id,email,password,"firstName","lastName","emailVerificationToken","updatedAt",provider,"googleId","isEmailVerified","emailVerifiedAt","lastLoginAt",avatar) values($1,$2,$3,$4,$5,$6,now(),$7,$8,$9,$10,$10,$11) on conflict do nothing returning *`,
          id(),
          b.email,
          google ? null : await hash(b.password, rounds(c)),
          b.firstName || '',
          b.lastName || '',
          t,
          google ? 'GOOGLE' : 'LOCAL',
          google ? b.googleId : null,
          google,
          google ? new Date() : null,
          google ? b.avatar || null : null,
        )
        if (!user) fail(400, 'User already exists with this email')
        if (t) send(c, user.email, 'verify-email', t)
      } else {
        if (google && user.googleId && user.googleId !== b.googleId)
          fail(401, 'Invalid Google credentials')
        user = await db.one(
          google
            ? `update users set "googleId"=$2,avatar=coalesce($3,avatar),"isEmailVerified"=true,"emailVerifiedAt"=coalesce("emailVerifiedAt",now()),"emailVerificationToken"=null,"lastLoginAt"=now(),"updatedAt"=now() where id=$1 returning *`
            : `update users set "lastLoginAt"=now(),"updatedAt"=now() where id=$1 returning *`,
          user.id,
          ...(google ? [b.googleId, b.avatar || null] : []),
        )
      }
      return ok(
        c,
        {
          user: publicUser(user),
          tokens: await issue(c, user),
          isNewUser: google ? fresh : undefined,
        },
        fresh
          ? google
            ? 'User registered successfully with Google'
            : 'User registered successfully. Please check your email for verification.'
          : 'Login successful',
        fresh ? 201 : 200,
      )
    })
  app.post(base + 'refresh-token', async (c) => {
    const t = getCookie(c, 'refreshToken') || c.var.body.refreshToken
    if (!t) fail(404, 'Refresh token not found')
    const claims = await jwtVerify(t, key(c.env.JWT_REFRESH_SECRET), {
      algorithms: ['HS256', 'HS384', 'HS512'],
    }).catch(() => fail(404, 'Invalid refresh token'))
    const u = await c.var.db.one(
      'select * from users where id=$1 for update',
      claims.payload.id,
    )
    if (
      !u ||
      !(await c.var.db.one(
        'delete from refresh_tokens where token=$1 and "userId"=$2 and "expiresAt">now() returning id',
        t,
        u.id,
      ))
    )
      fail(401, 'Invalid or expired refresh token')
    if (!u.isActive) fail(401, 'Account is deactivated')
    return ok(c, { tokens: await issue(c, u) }, 'Token refreshed successfully')
  })
  for (const all of [true, false])
    app.post(base + (all ? 'logout-all' : 'logout'), async (c) => {
      await c.var.db.one(
        'delete from refresh_tokens where ' +
          (all ? '"userId"' : 'token') +
          '=$1',
        all
          ? c.var.user.id
          : getCookie(c, 'refreshToken') || c.var.body.refreshToken,
      )
      for (const k of ['accessToken', 'refreshToken'])
        deleteCookie(c, k, { path: '/' })
      return ok(
        c,
        undefined,
        all ? 'Logged out from all devices' : 'Logout successful',
      )
    })
  app.get(base + 'profile', async (c) => {
    const { count } = await c.var.db.one(
      'select count(*)::int from refresh_tokens where "userId"=$1',
      c.var.user.id,
    )
    return ok(c, {
      user: { ...publicUser(c.var.user), _count: { refreshTokens: count } },
      activeDevices: count,
    })
  })
  app.put(base + 'profile', async (c) => {
    const { body: b, user: u, db } = c.var
    validate(b, 'profile')
    const t = b.email && b.email !== u.email ? token() : null
    if (t && (await db.one('select id from users where email=$1', b.email)))
      fail(400, 'Email already in use')
    const row = await db.one(
      `update users set "firstName"=$2,"lastName"=$3,"pfpFrame"=$4,email=$5,"emailVerificationToken"=$6,"isEmailVerified"=$7,"emailVerifiedAt"=$8,"updatedAt"=now() where id=$1 returning *`,
      u.id,
      b.firstName ?? u.firstName,
      b.lastName ?? u.lastName,
      b.pfpFrame ?? u.pfpFrame,
      b.email ?? u.email,
      t || u.emailVerificationToken,
      t ? false : u.isEmailVerified,
      t ? null : u.emailVerifiedAt,
    )
    if (t) send(c, row.email, 'verify-email', t)
    return ok(
      c,
      { user: publicUser(row) },
      'Profile updated successfully' +
        (t ? '. Please verify your new email address.' : ''),
    )
  })
  app.get('/api/users/me/sessions', async (c) =>
    ok(c, {
      sessions: await c.var.db.all(
        'select id,"createdAt","expiresAt","expiresAt"<now() as "isExpired" from refresh_tokens where "userId"=$1 order by "createdAt" desc',
        c.var.user.id,
      ),
    }),
  )
  app.delete('/api/users/me/sessions/:id', async (c) => {
    if (
      !(await c.var.db.one(
        'delete from refresh_tokens where id=$1 and "userId"=$2 returning id',
        c.req.param('id'),
        c.var.user.id,
      ))
    )
      fail(404, 'Session not found')
    return ok(c, undefined, 'Session revoked successfully')
  })
  app.post(base + 'forgot-password', async (c) => {
    const { db, body: b } = c.var
    validate(b, 'forgot')
    const u = await db.one(
      'select * from users where email=$1 for update',
      b.email,
    )
    if (u) {
      if (!u.password && u.provider === 'GOOGLE')
        fail(
          400,
          'This account uses Google sign-in. Please sign in with Google.',
        )
      const t = token()
      await db.one(
        `update users set "passwordResetToken"=$2,"passwordResetExpires"=now()+interval '10 minutes',"updatedAt"=now() where id=$1`,
        u.id,
        t,
      )
      send(c, u.email, 'reset-password', t)
    }
    return ok(
      c,
      undefined,
      'If an account with that email exists, a password reset link has been sent',
    )
  })
  for (const reset of [true, false])
    app.post(
      base + (reset ? 'reset-password' : 'change-password'),
      async (c) => {
        const { db, body: b } = c.var
        const u = reset
          ? await db.one(
              'select * from users where "passwordResetToken"=$1 and "passwordResetExpires">now() for update',
              b.token,
            )
          : c.var.user
        if (!u) fail(400, 'Invalid or expired reset token')
        if (
          !reset &&
          (!u.password ||
            typeof b.currentPassword !== 'string' ||
            !(await compare(b.currentPassword || '', u.password)))
        )
          fail(400, 'Current password is incorrect')
        const pass = reset ? b.password : b.newPassword
        if (typeof pass !== 'string' || !pass)
          fail(400, reset ? 'Password is required' : 'New password is required')
        await db.one(
          'update users set password=$2,"passwordResetToken"=null,"passwordResetExpires"=null,"updatedAt"=now() where id=$1',
          u.id,
          await hash(pass, rounds(c)),
        )
        await db.one(
          'delete from refresh_tokens where "userId"=$1 and token<>$2',
          u.id,
          reset ? '' : getCookie(c, 'refreshToken') || '',
        )
        return ok(
          c,
          undefined,
          reset ? 'Password reset successful' : 'Password changed successfully',
        )
      },
    )
  app.post(base + 'verify-email', async (c) => {
    const t = c.var.body.token
    if (!t)
      throw new Failure(400, 'Validation failed', [
        { field: 'token', message: 'Verification token is required', value: t },
      ])
    const old = await c.var.db.one(
      'select * from users where "emailVerificationToken"=$1 for update',
      t,
    )
    if (!old) fail(400, 'Invalid verification token')
    if (old.isEmailVerified)
      return ok(c, { user: publicUser(old) }, 'Email is already verified')
    const user = await c.var.db.one(
      'update users set "isEmailVerified"=true,"emailVerifiedAt"=now(),"updatedAt"=now() where id=$1 returning *',
      old.id,
    )
    return ok(c, { user: publicUser(user) }, 'Email verified successfully')
  })
  app.post(base + 'resend-verification', async (c) => {
    const u = c.var.user,
      t = token()
    if (u.isEmailVerified) fail(400, 'Email is already verified')
    await c.var.db.one(
      'update users set "emailVerificationToken"=$2,"updatedAt"=now() where id=$1',
      u.id,
      t,
    )
    send(c, u.email, 'verify-email', t)
    return ok(c, undefined, 'Verification email sent successfully')
  })
  app.get(base + 'google/status', (c) => {
    const u = c.var.user
    return ok(c, {
      isLinked: !!u.googleId,
      provider: u.provider,
      hasPassword: !!u.password,
      canUnlink: !!u.password || u.provider !== 'GOOGLE',
    })
  })
  app.post(base + 'google/link', async (c) => {
    const { db, user: u, body: b } = c.var
    if (!b.googleId) fail(400, 'googleId is required')
    if (
      typeof b.googleToken !== 'string' ||
      b.googleToken.split('.').length !== 3
    )
      fail(400, 'Google ID token required')
    await identity(c, true)
    if (
      await db.one(
        'select id from users where "googleId"=$1 and id<>$2',
        b.googleId,
        u.id,
      )
    )
      fail(400, 'This Google account is already linked to another account')
    const row = await db.one(
      'update users set "googleId"=$2,"updatedAt"=now()' +
        (u.email === b.googleEmail
          ? ', "isEmailVerified"=true,"emailVerifiedAt"=coalesce("emailVerifiedAt",now()),"emailVerificationToken"=null'
          : '') +
        ' where id=$1 returning *',
      u.id,
      b.googleId,
    )
    return ok(
      c,
      { user: publicUser(row) },
      'Google account linked successfully',
    )
  })
  app.delete(base + 'google/unlink', async (c) => {
    if (!c.var.user.password && c.var.user.provider === 'GOOGLE')
      fail(
        400,
        'Cannot unlink Google account. Please set a password first to maintain account access.',
      )
    const row = await c.var.db.one(
      `update users set "googleId"=null,provider='LOCAL',"updatedAt"=now() where id=$1 returning *`,
      c.var.user.id,
    )
    return ok(
      c,
      { user: publicUser(row) },
      'Google account unlinked successfully',
    )
  })
}
