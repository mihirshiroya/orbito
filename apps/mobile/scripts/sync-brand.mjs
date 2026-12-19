import { readFileSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const web = new URL('../../../Frontend/', import.meta.url)
const css = readFileSync(new URL('src/index.css', web), 'utf8')
const svg = readFileSync(new URL('public/orbito-icon.svg', web), 'utf8')
const paths = Array.from(svg.matchAll(/<path d="([^"]+)"/g), match => match[1])
const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1]
assert(viewBox && paths.length && paths.length === svg.match(/<path\b/g)?.length)

function palette(index) {
  const colors = {}
  for (const key of ['primary', 'canvas', 'border', 'text-primary']) {
    const matches = css.matchAll(new RegExp('--color-' + key + ':\\s*(#[0-9a-f]{6});', 'gi'))
    const value = Array.from(matches)[index]?.[1]
    assert(value, 'Missing color ' + key)
    colors[key] = value
  }
  return colors
}

const brand = { light: palette(0), dark: palette(1), viewBox, paths }
const output = new URL('../src/brand.json', import.meta.url)
const contents = JSON.stringify(brand, null, 2) + '\n'
if (process.argv.includes('--check')) {
  assert.equal(readFileSync(output, 'utf8'), contents, 'Regenerate with npm run sync-brand')
} else {
  writeFileSync(output, contents)
}
