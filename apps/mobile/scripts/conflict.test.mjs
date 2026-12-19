import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'
const api = createApi(
  'http://127.0.0.1:' + Number(process.env.TEST_API_PORT || 5000),
  true,
)
test('a stale mobile edit cannot overwrite another session', async () => {
  const user = {
    firstName: 'Local',
    lastName: 'Mobile',
    email: randomUUID() + '@example.com',
    password: randomUUID() + 'Za1!',
  }
  const mobile = await api.login(user, true)
  const web = await api.login(user)
  const old = await api.preferences(mobile.accessToken)
  assert.equal(old.conditionalUpdates, true)
  await api.preferences(web.accessToken, { occupation: 'Student' })
  await api.preferences(
    mobile.accessToken,
    { personality: 'Friendly' },
    false,
    old,
  )
  await assert.rejects(
    api.preferences(mobile.accessToken, { occupation: 'Writer' }, false, old),
    { status: 409 },
  )
  const current = await api.preferences(web.accessToken)
  assert.equal(current.fields.occupation, 'Student')
  assert.equal(current.fields.personality, 'Friendly')
  await Promise.all(
    [mobile, web].map(({ refreshToken }) => api.logout(refreshToken)),
  )
})
