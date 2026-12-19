import test from 'node:test'
import assert from 'node:assert/strict'
import { credentialKey, rejectedRefresh, resetToken } from '../src/security.ts'
import { createApi } from '../src/api.ts'

test('credentials are scoped by normalized API origin', () => {
  assert.notEqual(
    credentialKey('https://qa.example.com'),
    credentialKey('https://qa-example.com'),
  )
  assert.equal(
    credentialKey('https://QA.example.com:443'),
    credentialKey('https://qa.example.com/'),
  )
  assert.notEqual(
    credentialKey('https://qa.example.com:444'),
    credentialKey('https://qa.example.com'),
  )
})
test('invalid refresh and transient outages are distinct', () => {
  for (const status of [400, 401, 403, 404]) assert.ok(rejectedRefresh(status))
  for (const status of [429, 500, 503]) assert.ok(!rejectedRefresh(status))
})
test('reject insecure production origins and unexpected reset parameters', () => {
  for (const url of [
    'http://localhost:5000',
    'https://user:pass@example.org',
    'https://example.org?a=b',
    'https://example.org/auth',
  ])
    assert.throws(() => createApi(url))
  assert.throws(() => createApi('http://example.org', true))
  assert.ok(createApi('http://10.0.2.2:5000', true))
  const token = 'a'.repeat(64)
  assert.equal(resetToken(token), token)
  for (const bad of [null, [token], token + '1', 'https://example.org/', ''])
    assert.equal(resetToken(bad), undefined)
})
