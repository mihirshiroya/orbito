import assert from 'node:assert/strict'
import test from 'node:test'
import tokens from '../src/brand.json' with { type: 'json' }

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
  const [r, g, b] = rgb.map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function readable(a, b) {
  const x = luminance(a)
  const y = luminance(b)
  const ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  assert.ok(ratio >= 4.5, a + ' on ' + b + ' gives ' + ratio)
}

for (const mode of ['light', 'dark']) {
  test(mode + ' theme legibility', () => {
    const theme = tokens[mode]
    readable(theme['text-primary'], theme.background)
    readable(theme['text-secondary'], theme.canvas)
    readable(theme['text-secondary'], theme['surface-soft'])
    readable(mode === 'dark' ? theme.background : '#FFFFFF', theme.primary)
  })
}
