import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

test('workspace links resolve to tabs and preferences sheet', () => {
  const scheme = JSON.parse(readFileSync('app.json')).expo.scheme
  assert.equal(scheme, 'orbito')
  const tabs = readFileSync('app/(tabs)/_layout.tsx', 'utf8')
  for (const route of ['overview','kanban','notes','profile']) {
    assert.ok(tabs.includes("'" + route + "'"))
    assert.ok(existsSync('app/(tabs)/' + route + '.tsx'))
  }
  assert.ok(existsSync('app/preferences.tsx'))
})
