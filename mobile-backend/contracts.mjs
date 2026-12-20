import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { serve } from '@hono/node-server'
import { Client } from 'pg'
import { createApp, Limits } from './worker.ts'
import assert from 'node:assert/strict'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'

const app = createApp(
  () => new Client({ connectionString: process.env.TEST_DATABASE_URL }),
)
// Compare every registered HTTP method and public path with the Go router.
const normalize = (path) =>
  path.replace(/\{\w+\}|:\w+/g, ':param').replace(/\/$/, '') || '/'
const expected = []
let prefix = ''
for (const line of readFileSync(
  '../Backend/internal/api/server.go',
  'utf8',
).split('\n')) {
  const group = line.match(/r\.Route\("([^"]+)"/)
  if (group) prefix = group[1]
  const route = line.match(/\.(Get|Post|Put|Patch|Delete)\("([^"]+)"/)
  if (route && route[2].startsWith('/'))
    expected.push(
      route[1].toUpperCase() +
        ' ' +
        normalize((route[2].startsWith('/api/') ? '' : prefix) + route[2]),
    )
}
const actual = app.routes
  .filter((r) => r.method !== 'ALL')
  .map((r) => r.method + ' ' + normalize(r.path))
assert.deepEqual(actual.sort(), expected.sort())
console.log(actual.length + ' HTTP routes match the Go router')
if (!process.argv.includes('--integration')) process.exit(0)

const url = new URL(process.env.TEST_DATABASE_URL)
if (
  !['127.0.0.1', 'localhost'].includes(url.hostname) ||
  url.searchParams.has('host') ||
  !url.pathname.endsWith('_test')
)
  throw Error('Use a disposable local *_test database')
const objects = new Map()
const LIMITS = {
  getByName(name) {
    if (!objects.has(name)) {
      const data = new Map()
      const instance = new Limits({
        storage: {
          get: (k) => data.get(k),
          put: (k, v) => data.set(k, v),
          setAlarm: () => {},
        },
      })
      objects.set(name, { fetch: (url) => instance.fetch(new Request(url)) })
    }
    return objects.get(name)
  },
}
const env = {
  CLIENT_URL: 'https://test.invalid',
  EMAIL_FROM: 'test@example.com',
  RESEND_API_KEY: 'local-test',
  JWT_SECRET: 'test-access-secret',
  JWT_REFRESH_SECRET: 'test-refresh-secret',
  GOOGLE_CLIENT_ID: 'test-client',
  BCRYPT_ROUNDS: '4',
  LIMITS,
}
const { publicKey, privateKey } = await generateKeyPair('RS256')
const jwk = await exportJWK(publicKey)
globalThis.fetch = async (input) => {
  if (String(input) === 'https://api.resend.com/emails')
    return Response.json({ id: crypto.randomUUID() })
  assert.equal(String(input), 'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({ keys: [jwk] })
}
async function handle(req) {
  if (req.method === 'POST' && req.url.includes('/auth/google/')) {
    const body = await req.clone().json()
    if (body.googleToken === 'test.google.identity') {
      body.googleToken = await new SignJWT({
        email: body.email,
        email_verified: true,
      })
        .setSubject(body.googleId)
        .setAudience(env.GOOGLE_CLIENT_ID)
        .setIssuer('https://accounts.google.com')
        .setExpirationTime('5m')
        .setProtectedHeader({ alg: 'RS256' })
        .sign(privateKey)
      const headers = new Headers(req.headers)
      headers.delete('content-length')
      req = new Request(req.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      })
    }
  }
  return app.fetch(req, env)
}
const server = serve({ fetch: handle, hostname: '127.0.0.1', port: 0 })
await once(server, 'listening')
const dir = mkdtempSync(resolve(tmpdir(), 'orbito-contract-'))
try {
  // Keep the Go fixtures, migrations and assertions. Redirect only HTTP to
  // the temporary loopback TypeScript server, with one rate budget per test.
  const source = resolve('../Backend/internal/api/integration_test.go')
  const overlay = resolve(dir, 'integration_test.go')
  const original = readFileSync(source, 'utf8')
  const target = 'srv := httptest.NewServer(s.Routes())'
  assert(original.includes(target))
  writeFileSync(
    overlay,
    original
      .replace('import (', 'import (\n"net/http/httputil"\n"net/url"')
      .replace(
        target,
        `
origin,_:=url.Parse("http://127.0.0.1:${server.address().port}")
proxy:=httputil.NewSingleHostReverseProxy(origin)
srv:=httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request){
 r.Header.Set("CF-Connecting-IP",t.Name())
 proxy.ServeHTTP(w,r)
}))`,
      ),
  )
  const config = resolve(dir, 'overlay.json')
  writeFileSync(config, JSON.stringify({ Replace: { [source]: overlay } }))
  const child = spawn(
    'go',
    [
      'test',
      '-overlay',
      config,
      '-count=1',
      '-run',
      '^TestIntegration',
      '-v',
      './internal/api',
    ],
    { cwd: '../Backend', stdio: 'inherit' },
  )
  process.exitCode = (await once(child, 'exit'))[0] ?? 1
} finally {
  server.close()
  server.closeAllConnections()
  rmSync(dir, { recursive: true, force: true })
}
