import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'
const api = createApi(
  'http://127.0.0.1:' + Number(process.env.TEST_API_PORT || 5000),
  true,
)
test('registration, onboarding, refresh, returning user and logout', async () => {
  const user = {
    firstName: 'Local',
    lastName: 'Mobile',
    email: randomUUID() + '@example.com',
    password: randomUUID() + 'Za1!',
  }
  const first = await api.login(user, true)
  const profile = await api.profile(first.accessToken)
  const dashboard = await api.dashboard(first.accessToken)
  assert.equal(dashboard.weekSeries.length, 7)
  assert.equal(dashboard.hourlyHeatmap.length, 168)
  assert.equal(dashboard.hourlyHeatmap[23].hour, 23)
  assert.ok(Array.isArray(dashboard.activity))
  assert.ok(dashboard.metrics.some((m) => m.key === 'focus'))
  assert.equal(profile.email, user.email)
  await api.updateName(first.accessToken, 'Test', 'Mobile')
  assert.equal((await api.profile(first.accessToken)).firstName, 'Test')
  assert.equal(
    (await api.preferences(first.accessToken)).onboardingComplete,
    false,
  )
  const done = await api.preferences(
    first.accessToken,
    { occupation: 'Designer', reminderMinutes: '10' },
    true,
  )
  assert.equal(done.onboardingComplete, true)
  assert.equal(done.firstCompletion, true)
  assert.equal(
    (await api.preferences(first.accessToken, {}, true)).firstCompletion,
    false,
  )
  const next = await api.refresh(first.refreshToken)
  assert.equal((await api.profile(next.accessToken)).id, profile.id)
  await assert.rejects(api.refresh(first.refreshToken))
  await api.logout(next.refreshToken)
  await assert.rejects(api.refresh(next.refreshToken))
  const returning = await api.login({
    email: user.email,
    password: user.password,
  })
  const settings = await api.preferences(returning.accessToken)
  assert.equal(settings.onboardingComplete, true)
  assert.equal(settings.fields.occupation, 'Designer')
  const report = await api.report(returning.accessToken, '2024-02')
  assert.ok(report.heatmap.length > 0)
  assert.equal(report.monthly.days.length, 29)
  assert.equal(report.monthly.days[0].date, '2024-02-01')
  assert.ok(report.achievements.length > 0)
  const sessions = await api.devices(returning.accessToken)
  assert.equal(sessions.length, 1)
  await api.revoke(returning.accessToken, sessions[0].id)
  await assert.rejects(api.refresh(returning.refreshToken))
  const current = await api.login({
    email: user.email,
    password: user.password,
  })
  const password = randomUUID() + 'Za1!'
  await api.changePassword(current.accessToken, user.password, password)
  await assert.rejects(api.refresh(current.refreshToken))
  const changed = await api.login({ email: user.email, password })
  await api.logoutAll(changed.accessToken)
  await assert.rejects(api.refresh(changed.refreshToken))
})
