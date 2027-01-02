// The design standard against the code: DESIGN.md, tokens.css, palette.css, BRAND.md and the kit.
import { expect, test } from 'bun:test'

const read = (path: string) => Bun.file(new URL(path, import.meta.url)).text()
const standard = await read('../DESIGN.md')
const tokens = await read('./tokens.css')
const palette = await read('./public/palette.css')
const brand = await read('./BRAND.md')
const kit = await read('./kit.html')

type Tree = { [name: string]: unknown }
const front = Bun.YAML.parse(standard.match(/^---\n([\s\S]*?)\n---\n/)![1]) as {
  colors: Record<string, string> & Record<'light' | 'dark', Record<string, string>>
  typography: Tree & { code: { fontFamily: string } }
}
const { colors } = front

// The custom properties of one rule, named without the dashes.
function properties(css: string, selector: string) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '').match(new RegExp('^' + selector + ' \\{([^}]*)\\}', 'm'))
  if (!body) throw Error('No rule for ' + selector)
  return new Map(
    [...body[1].matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2].toLowerCase()]),
  )
}
const day = properties(tokens, ':root')
const night = new Map([...day, ...properties(tokens, 'body\\.night')])
const resolve = (value: string): string => {
  const alias = value.match(/^var\(--([\w-]+)\)$/)
  return alias ? resolve(day.get(alias[1])!) : value
}

test('colours and custom properties agree, both ways', () => {
  const named = Object.entries(colors)
    .filter(([name, value]) => typeof value === 'string' && name !== 'primary' && name !== 'on-primary')
    .map(([name, value]) => [name, String(value).toLowerCase()])
  const literals = [...day].filter(([, value]) => Bun.color(value, 'css') !== null)
  expect(Object.fromEntries(named)).toEqual(Object.fromEntries(literals))
})

test('primary is sun, and on-primary is ink', () => {
  expect(colors.primary).toBe(colors.sun)
  expect(colors['on-primary']).toBe(colors.ink)
})

test('the light and dark roles are what :root and body.night give', () => {
  const roles = {
    surface: 'bg',
    'surface-container': 'card',
    'on-surface': 'text',
    outline: 'line',
    shadow: 'shadow',
    muted: 'muted',
  }
  for (const [mode, map] of [
    ['light', day],
    ['dark', night],
  ] as const)
    expect(
      Object.fromEntries(Object.entries(colors[mode]).map(([key, value]) => [key, value.toLowerCase()])),
      mode,
    ).toEqual(Object.fromEntries(Object.entries(roles).map(([key, name]) => [key, resolve(map.get(name)!)])))
})

test('the brand kit palette has the same values', () => {
  const shipped = properties(palette, ':root')
  expect(shipped.size).toBeGreaterThan(0)
  for (const [name, value] of shipped) expect(day.get(name), '--' + name).toBe(value)
})

test('the colour table in BRAND.md has the same values', () => {
  // The first two table lines are the header and its rule.
  const rows = brand
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
  expect(rows.length).toBeGreaterThan(0)
  for (const row of rows) {
    const [, label, hex] = row.split('|').map((cell) => cell.trim())
    const name = label.toLowerCase().replaceAll(' ', '-')
    expect(String(colors[name]).toLowerCase(), label).toBe(hex.toLowerCase())
  }
})

test('every type face is loaded by tokens.css', () => {
  const families = (node: Tree): string[] =>
    Object.entries(node).flatMap(([key, value]) => {
      if (key === 'fontFamily') return [String(value)]
      return value && typeof value === 'object' ? families(value as Tree) : []
    })
  const used = new Set(families(front.typography))
  used.delete(front.typography.code.fontFamily)
  expect(used.size).toBeGreaterThan(0)
  for (const family of used) {
    const slug = family.toLowerCase().replaceAll(' ', '-')
    expect(tokens, family).toMatch(new RegExp(`@import "@fontsource(?:-variable)?/${slug}/`))
  }
})

test('DESIGN.md and the kit name the same parts', () => {
  const referenced = new Set([...standard.matchAll(/@site\/kit\.html#([\w-]+)/g)].map((match) => match[1]))
  const ids = new Set([...kit.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]))
  for (const id of referenced) expect(ids.has(id), 'kit.html has no id ' + id).toBe(true)
  const sections = [...kit.matchAll(/<!-- COMPONENT: ([\w-]+) -->/g)].map((match) => match[1])
  expect(sections).toEqual(
    expect.arrayContaining(
      (
        'colors type shapes motion wordmark kicker headline button text-link verb-tile chip panel tally ' +
        'gesture-card ticket blackboard step-card pill caption sign painting dialog squiggle focus'
      ).split(' '),
    ),
  )
  for (const id of sections) {
    expect(ids.has(id), 'kit.html has no id ' + id).toBe(true)
    expect(referenced.has(id), 'DESIGN.md does not point at ' + id).toBe(true)
  }
})
