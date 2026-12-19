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
  for (const key of ['primary', 'canvas', 'border', 'text-primary', 'text-secondary', 'surface', 'surface-soft', 'background']) {
    const matches = css.matchAll(new RegExp('--color-' + key + ':\\s*(#[0-9a-f]{6});', 'gi'))
    const value = Array.from(matches)[index]?.[1]
    assert(value, 'Missing color ' + key)
    colors[key] = value
  }
  return colors
}

const brand = {
  light: palette(0), dark: palette(1), viewBox, paths,
  space: { small: 8, medium: 12, large: 16, page: 24 },
  radius: { control: 8, card: 9 },
  font: { body: 'Inter', display: 'Outfit', regular: 400, medium: 500, semibold: 600 },
  shadow: { x: 0, y: 1, blur: 2, color: '#00000008' },
  transition: 150,
}
const outputs = ['../src/brand.json', '../../../packages/design-tokens/tokens.json']
const contents = JSON.stringify(brand, null, 2) + '\n'
for (const path of outputs) {
  const output = new URL(path, import.meta.url)
  if (process.argv.includes('--check')) {
    assert.equal(readFileSync(output, 'utf8'), contents, 'Regenerate with npm run sync-brand')
  } else {
    writeFileSync(output, contents)
  }
}
