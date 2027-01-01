import test from 'node:test'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { temp, run, json } from './helpers.mjs'

test('naivemation identifies itself in help and invalid-command guidance', (t) => {
  const cwd = temp(t)
  const help = run(cwd, '--help')
  assert.match(help, /naivemation create <directory>/)
  assert.match(help, /naivemation playtest/)
  assert.throws(() => run(cwd, 'unknown'), /naivemation: .*naivemation --help/)
})

test('bare create copies the editable skit with its own tools and skills', (t) => {
  const cwd = temp(t)
  const result = JSON.parse(run(cwd, 'create', '.', '--no-install'))
  assert.equal(result.mode, 'skit')
  assert.equal(result.next, 'bun install && naivemation dev --lan')
  for (const file of [
    'index.html',
    'src/main.ts',
    'src/recipe.ts',
    'src/paint.ts',
    'src/counter.ts',
    'src/script.ts',
    'src/story.ts',
    'src/stage.ts',
    'art/clerk.sculta',
    'art/cup.sculta',
    'art/build.ts',
    'tests/rig.ts',
    'tests/playtest.ts',
  ]) {
    assert.deepEqual(readFileSync(join(cwd, file)), readFileSync(join('examples/skit', file)), file)
  }
  for (const action of ['acting.remix', 'capture.share']) {
    const row = execFileSync(process.execPath, ['scripts/context.mjs', action], { cwd, encoding: 'utf8' })
    assert.ok(row.includes('| ' + action + ' |'))
    assert.ok(row.includes('src/recipe.ts'))
  }
  const manifest = json(join(cwd, 'package.json'))
  assert.equal(manifest.naivemation.project, 'story')
  assert.match(manifest.packageManager, /^bun@/)
  assert.ok(!JSON.stringify(manifest).includes('workspace:'))
  for (const path of ['node_modules', 'dist', 'bun.lock', 'public/models', 'src/player.json']) {
    assert.ok(!existsSync(join(cwd, path)), path)
  }
  assert.match(readFileSync(join(cwd, '.gitignore'), 'utf8'), /^\/public\/models\/$/m)
  const skill = readFileSync(join(cwd, '.agents/skills/web-game-lab/SKILL.md'), 'utf8')
  assert.match(skill, /naivemation critique/)
  assert.equal(readFileSync(join(cwd, '.claude/skills/web-game-lab/SKILL.md'), 'utf8'), skill)
  assert.throws(() => run(cwd, 'asset', 'import', 'missing.png'), /requires a Chomp! project/)
})

test('explicit 2D and 3D flags still create editable Chomp projects', (t) => {
  const cwd = temp(t)
  for (const mode of ['2d', '3d']) {
    run(cwd, 'create', mode, '--' + mode, '--no-install')
    const game = join(cwd, mode)
    assert.equal(json(join(game, 'src/settings.json')).mode, mode)
    for (const path of ['package.json', 'index.html', 'src/main.ts', 'tests/check.mjs', 'src/player.json'])
      assert.ok(existsSync(join(game, path)), path)
    const manifest = json(join(game, 'package.json'))
    assert.match(manifest.packageManager, /^bun@/)
    assert.ok(!JSON.stringify(manifest).includes('workspace:'))
    assert.ok(!existsSync(join(game, 'package-lock.json')))
    assert.match(manifest.scripts.check, /^bun /)
    const skill = readFileSync(join(game, '.agents/skills/web-game-lab/SKILL.md'), 'utf8')
    assert.match(skill, /naivemation playtest/)
    assert.equal(readFileSync(join(game, '.claude/skills/web-game-lab/SKILL.md'), 'utf8'), skill)
    assert.ok(!existsSync(join(game, 'node_modules')))
    writeFileSync(join(game, 'index.html'), 'keep')
    assert.throws(() => run(cwd, 'create', mode, '--no-install'), /empty/)
    assert.equal(readFileSync(join(game, 'index.html'), 'utf8'), 'keep')
  }
  assert.throws(() => run(cwd, 'create', 'x', '--2d', '--3d'), /choose/i)
  assert.throws(() => run(cwd, 'build'), /game project/)
})
