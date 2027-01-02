import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { run, temp } from './helpers.mjs'

function verifyRoutes(root, example) {
  const files = new Map()
  function read(name) {
    if (!files.has(name)) files.set(name, readFileSync(join(root, name), 'utf8'))
    return files.get(name)
  }
  const guide = read('AGENTS.md')
  assert.equal(read('CLAUDE.md').trim(), '@AGENTS.md')
  for (const file of ['docs/feature-map.md', 'docs/components.md']) assert.ok(guide.includes(file))
  const rows = (name) =>
    read(name)
      .trim()
      .split('\n')
      .filter((line) => /^\| [a-z]/.test(line))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      )
  const features = rows('docs/feature-map.md')
  const owners = rows('docs/components.md').map(([id]) => id)
  const ids = features.map(([id]) => id)
  assert.ok(ids.includes(example))
  assert.equal(new Set(ids).size, ids.length)
  for (const [id, , , entry, check] of features) {
    assert.equal(read('docs/feature-map.md').split('| ' + id + ' |').length, 2, id + ' must match one row')
    const prefix = id.split('.')[0]
    assert.equal(owners.filter((owner) => owner === prefix).length, 1, id)
    assert.equal(
      read('docs/components.md').split('| ' + prefix + ' |').length,
      2,
      prefix + ' must match one row',
    )
    const [, path, symbol] = entry.match(/^`([^#]+)#(\w+)`$/) ?? []
    assert.ok(path && new RegExp('function ' + symbol + '[(<]').test(read(path)), id + ' entry point')
    assert.ok(check, id + ' evidence')
    for (const [, file] of check.matchAll(/`(tests\/[^\x60]+)`/g)) read(file)
  }
}

test('toolkit feature IDs resolve to one owner and an actual entry point', () => {
  verifyRoutes('.', 'asset.import')
})
test('generated games carry standalone instructions and player lookups', (t) => {
  const root = temp(t)
  run(root, 'create', '.', '--3d', '--no-install')
  verifyRoutes(root, 'round.dodge')
})
