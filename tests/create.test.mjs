import test from 'node:test'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { temp, run, json } from './helpers.mjs'

test('naivemation identifies itself in help and invalid-command guidance', (t) => {
  const cwd = temp(t)
  const help = run(cwd, '--help')
  assert.match(help, /naivemation create <directory>/)
  assert.match(help, /--scene skit\|flair/)
  assert.match(help, /naivemation playtest/)
  assert.throws(() => run(cwd, 'unknown'), /naivemation: .*naivemation --help/)
})

function checkStory(cwd, scene, files) {
  for (const file of [
    'index.html',
    'package.json',
    'docs/feature-map.md',
    'scripts/context.mjs',
    'src/main.ts',
    'src/recipe.ts',
    'src/paint.ts',
    'src/counter.ts',
    'src/script.ts',
    'src/stage.ts',
    'src/style.css',
    'art/build.ts',
    'tests/rig.ts',
    'tests/playtest.ts',
    ...files,
  ]) {
    assert.deepEqual(readFileSync(join(cwd, file)), readFileSync(join('examples', scene, file)), file)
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
  for (const path of [
    'node_modules',
    'dist',
    '.scratch',
    '.DS_Store',
    'bun.lock',
    'public/models',
    'src/player.json',
  ]) {
    assert.ok(!existsSync(join(cwd, path)), path)
  }
  assert.match(readFileSync(join(cwd, '.gitignore'), 'utf8'), /^\/public\/models\/$/m)
  const skill = readFileSync(join(cwd, '.agents/skills/web-game-lab/SKILL.md'), 'utf8')
  assert.match(skill, /naivemation critique/)
  assert.deepEqual(readFileSync(join(cwd, 'LICENSE')), readFileSync('LICENSE'))
  for (const path of [
    'web-game-lab/SKILL.md',
    'character-direction/SKILL.md',
    'naive-art-mation/SKILL.md',
    'naive-art-mation/references/workshop.md',
    'naive-art-mation/references/performance.md',
  ]) {
    const file = join('skills', path)
    for (const client of ['.agents', '.claude']) {
      assert.deepEqual(readFileSync(join(cwd, client, file)), readFileSync(file))
    }
  }
  assert.throws(() => run(cwd, 'asset', 'import', 'missing.png'), /requires a Chomp! project/)
}

test('bare create copies the editable skit with its own tools and skills', (t) => {
  const cwd = temp(t)
  const result = JSON.parse(run(cwd, 'create', '.', '--no-install'))
  assert.equal(result.mode, 'skit')
  assert.equal(result.next, 'bun install && naivemation dev --lan')
  checkStory(cwd, 'skit', ['src/story.ts', 'art/clerk.sculta', 'art/cup.sculta'])
})

test('explicit scenes copy standalone stories with their own remix tools', (t) => {
  const cwd = temp(t)
  for (const mode of ['skit', 'flair']) {
    const result = JSON.parse(run(cwd, 'create', mode, '--scene', mode, '--no-install'))
    const directory = realpathSync(join(cwd, mode))
    assert.deepEqual(result, { directory, mode, next: 'bun install && naivemation dev --lan' })
    checkStory(
      directory,
      mode,
      mode === 'skit'
        ? ['src/story.ts', 'art/clerk.sculta', 'art/cup.sculta']
        : [
            'art/bartender.sculta',
            'art/props.sculta',
            'src/hands.ts',
            'src/choreo.ts',
            'src/two-bone.ts',
            'src/socket.ts',
          ],
    )
  }
})

test('invalid scene selection leaves the destination untouched', (t) => {
  const cwd = temp(t)
  for (const args of [['studio'], [''], ['flair', '--2d'], ['flair', '--3d'], ['skit', '--2d']]) {
    assert.throws(() => run(cwd, 'create', 'invalid', '--scene', ...args, '--no-install'), /scene/i)
    assert.ok(!existsSync(join(cwd, 'invalid')))
  }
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
