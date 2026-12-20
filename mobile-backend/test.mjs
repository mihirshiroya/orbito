import { accounts } from './accounts.mjs'
import { serve } from '@hono/node-server'
import { Client } from 'pg'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createApp } from './worker.ts'
const url = new URL(process.env.TEST_DATABASE_URL)
if (
  !['127.0.0.1', 'localhost'].includes(url.hostname) ||
  url.searchParams.has('host') ||
  !url.pathname.endsWith('_test')
)
  throw Error('Use a disposable local *_test database')
const env = {
  CLIENT_URL: 'https://test.invalid',
  EMAIL_FROM: 'test@example.com',
  RESEND_API_KEY: 'local-test',
  DATABASE_URL: url.href,
  JWT_SECRET: crypto.randomUUID(),
  JWT_REFRESH_SECRET: crypto.randomUUID(),
  BCRYPT_ROUNDS: '4',
}
const messages = []
globalThis.fetch = async (input, init) => {
  if (String(input) !== 'https://api.resend.com/emails')
    throw Error('Unexpected network request')
  messages.push(JSON.parse(init.body))
  return Response.json({ id: crypto.randomUUID() })
}
await accounts(env, messages)
const app = createApp(() => new Client({ connectionString: url.href }))
const server = serve({
  fetch: (req) => app.fetch(req, env),
  hostname: '127.0.0.1',
  port: 0,
})
await once(server, 'listening')
try {
  const files = ['local-api', 'session', 'board', 'notes', 'conflict'].map(
    (name) => 'scripts/' + name + '.test.mjs',
  )
  const child = spawn(process.execPath, ['--test', ...files], {
    cwd: '../apps/mobile',
    env: {
      PATH: process.env.PATH,
      TEST_API_PORT: String(server.address().port),
    },
    stdio: 'inherit',
  })
  process.exitCode = (await once(child, 'exit'))[0] ?? 1
} finally {
  server.close()
  server.closeAllConnections()
}
