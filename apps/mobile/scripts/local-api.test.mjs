import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'

// Deliberately fixed to the local server. Never point this at a shared database.
const origin = 'http://127.0.0.1:' + Number(process.env.TEST_API_PORT || 5000)
const api = createApi(origin, true)
test('reject insecure or credential-bearing origins', () => {
  assert.throws(() => createApi(origin))
  assert.throws(() => createApi('http://example.com', true))
  assert.throws(() => createApi('https://user:pass@example.com'))
})

async function session(action, account) {
  const response = await fetch(origin + '/api/auth/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(account),
  })
  assert.ok(response.ok, action + ' returned ' + response.status)
  return (await response.json()).data.tokens.accessToken
}

test('existing accounts share persisted data only with their own sessions', async () => {
  assert.equal((await api.ready()).database, true)
  await assert.rejects(api.preferences(''), { status: 401 })
  const account = () => ({
    firstName: 'Local', lastName: 'Mobile',
    email: randomUUID() + '@example.com', password: randomUUID() + 'Za1!',
  })
  const first = account()
  const a = await session('register', first)
  const b = await session('register', account())
  const patch = { acquire: [{ name: 'Drawing', progress: 35, resources: ['Course'] }] }
  await api.preferences(a, patch)
  await api.preferences(a, patch)
  await api.preferences(a, { occupation: 'Designer' })
  const next = await session('login', first)
  const saved = await api.preferences(next)
  assert.deepEqual(saved.fields.acquire, patch.acquire)
  assert.equal(saved.fields.occupation, 'Designer')
  assert.equal((await api.preferences(b)).fields.acquire, undefined)
})
