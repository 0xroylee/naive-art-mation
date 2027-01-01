import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { run, temp } from './helpers.mjs'

function installedSkill(root) {
  const skill = (folder) => readFileSync(join(root, folder, 'skills/web-game-lab/SKILL.md'), 'utf8')
  const agent = skill('.agents')
  assert.equal(agent, skill('.claude'))
  const direction = (folder) =>
    readFileSync(join(root, folder, 'skills/character-direction/SKILL.md'), 'utf8')
  assert.equal(direction('.agents'), direction('.claude'))
  assert.equal(direction('.agents'), readFileSync('skills/character-direction/SKILL.md', 'utf8'))
  verifyCharacterSkill(root)
  assert.match(agent, /character-direction/)
  return agent
}

test('init can guide a creator without a game or design files', (t) => {
  const root = temp(t)
  run(root, 'init')
  assert.ok(!existsSync(join(root, 'docs')))
  const guide = installedSkill(root)
  assert.match(guide, /naivemation create/)
  assert.match(guide, /if .*missing/i)
  assert.match(guide, /stale/i)
})

test('created games route one action to a choice, failure and test', (t) => {
  const parent = temp(t)
  for (const mode of ['2d', '3d']) {
    run(parent, 'create', mode, '--' + mode, '--no-install')
    const game = join(parent, mode)
    const skill = installedSkill(game)
    assert.ok(skill.includes('docs/round-design.md'))
    const read = (file) => readFileSync(join(game, 'docs', file + '.md'), 'utf8')
    const design = read('round-design')
    const rows = design.split('\n').filter((line) => /^\| \d\d \|/.test(line))
    assert.equal(rows.length, 20)
    const names = new Set()
    rows.forEach((row, i) => {
      const cells = row
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim())
      assert.equal(cells.length, 5)
      assert.ok(cells.every(Boolean))
      assert.equal(cells[0], String(i + 1).padStart(2, '0'))
      names.add(cells[1])
    })
    assert.equal(names.size, 20)
    assert.match(rows[8], /Telegraphed danger/)
    assert.ok(!skill.includes(rows[8]))
    for (const line of read('feature-map').split('\n')) {
      const id = line.match(/^\| ([a-z]+\.\w+) \|/)?.[1]
      if (!id) continue
      const routes = design.split('\n').filter((r) => r.startsWith('| ' + id + ' |'))
      assert.equal(routes.length, 1, id)
      const key = routes[0].split('|')[2].trim()
      assert.ok(
        rows.some((r) => r.startsWith('| ' + key + ' |')),
        id,
      )
    }
  }
})

test('one action reuses only current routing context', (t) => {
  const cwd = temp(t)
  run(cwd, 'create', '.', '--3d', '--no-install')
  const lookup = (...args) =>
    execFileSync(process.execPath, ['scripts/context.mjs', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' })
  const id = 'round.dodge'
  const first = lookup(id)
  assert.match(first, /src\/rules.ts#advance/)
  assert.match(first, /tests\/check.mjs/)
  assert.match(first, /\| round \|/)
  assert.match(first, /Telegraphed danger/)
  assert.doesNotMatch(first, /input.start|art.scene|Perfect timing/)
  const token = first.match(/^context ([a-f0-9]{16})$/m)[1]
  const repeat = () => lookup(id, '--since', token)
  assert.equal(repeat().trim(), 'unchanged')
  assert.match(lookup('round.win', '--since', token), /round.win/)
  for (const args of [
    [id, '--since'],
    [id, '--since', 'x'],
    [id, '--since', token, 'extra'],
    ['round.*'],
    ['round.nope'],
  ])
    assert.throws(() => lookup(...args))

  mkdirSync(join(cwd, 'public'), { recursive: true })
  const asset = join(cwd, 'public', 'skin.glb')
  writeFileSync(asset, 'model')
  assert.equal(repeat().trim(), 'unchanged', 'media is outside routing context')
  unlinkSync(asset)
  for (const file of [
    'src/rules.ts',
    'tests/check.mjs',
    'src/settings.json',
    'index.html',
    'docs/round-design.md',
  ]) {
    const path = join(cwd, file)
    const old = readFileSync(path, 'utf8')
    writeFileSync(
      path,
      file.startsWith('docs/') ? old.replace('Telegraphed danger', 'Visible danger') : old + '\n',
    )
    assert.match(repeat(), /round.dodge/, file)
    writeFileSync(path, old)
  }
  assert.equal(repeat().trim(), 'unchanged')
  for (const file of ['src/rules.ts', 'tests/check.mjs', 'docs/feature-map.md', 'docs/components.md']) {
    const path = join(cwd, file)
    const old = readFileSync(path, 'utf8')
    unlinkSync(path)
    assert.throws(repeat)
    writeFileSync(path, old)
  }
  writeFileSync(join(cwd, 'src/rules.ts'), 'function renamed() {}')
  assert.throws(repeat, /advance/)
})

test('init checks all skills before writing and preserves a custom character director', (t) => {
  const root = temp(t)
  const custom = join(root, '.claude/skills/character-direction')
  mkdirSync(custom, { recursive: true })
  const file = join(custom, 'SKILL.md')
  writeFileSync(file, 'My character direction')
  assert.throws(() => run(root, 'init'), /Existing skill differs/)
  assert.equal(readFileSync(file, 'utf8'), 'My character direction')
  assert.ok(!existsSync(join(root, '.agents')))
  assert.ok(!existsSync(join(root, '.claude/skills/web-game-lab')))
  unlinkSync(file)
  run(root, 'init')
  run(root, 'init')
  installedSkill(root)
})

test('init preserves a customized performance guide without partial installation', (t) => {
  const root = temp(t)
  const folder = join(root, '.claude/skills/naive-art-mation/references')
  mkdirSync(folder, { recursive: true })
  const guide = join(folder, 'performance.md')
  writeFileSync(guide, 'Custom gesture notes')
  assert.throws(() => run(root, 'init'), /Existing skill differs/)
  assert.equal(readFileSync(guide, 'utf8'), 'Custom gesture notes')
  assert.ok(!existsSync(join(root, '.agents')))
  assert.ok(!existsSync(join(folder, 'workshop.md')))
})

function verifyCharacterSkill(root) {
  for (const file of ['SKILL.md', 'references/workshop.md', 'references/performance.md']) {
    const path = join('skills/naive-art-mation', file)
    for (const client of ['.agents', '.claude']) {
      assert.equal(readFileSync(join(root, client, path), 'utf8'), readFileSync(path, 'utf8'))
    }
  }
}

test('the checkout exposes the character skill and both guides without init', () => {
  verifyCharacterSkill('.')
})
