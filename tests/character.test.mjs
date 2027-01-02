import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { json, run, temp } from './helpers.mjs'

const studio = resolve('examples/studio')
const manifest = json(join(studio, 'src/manifest.json'))

test('character library lists the shared cast and construction parts', (t) => {
  const cwd = temp(t)
  assert.deepEqual(JSON.parse(run(cwd, 'cast', 'list')), { cast: manifest.cast })
  assert.deepEqual(JSON.parse(run(cwd, 'parts', 'list')), { parts: manifest.parts })
  assert.throws(() => run(cwd, 'parts', 'list', 'extra'), /Invalid command/)
  assert.throws(() => run(cwd, 'cast', 'list', '--base', 'courier'), /Invalid option/)
})

test('create copies the studio and applies the selected body recipe', (t) => {
  const cwd = temp(t)
  const directory = join(cwd, 'desk-clerk')
  mkdirSync(directory)
  const result = JSON.parse(run(cwd, 'character', 'create', 'desk-clerk', '--base', 'clerk', '--no-install'))
  const recipe = { ...manifest.presets.clerk, id: 'desk-clerk', defaultActor: 'biped' }
  assert.equal(result.id, recipe.id)
  assert.equal(result.base, 'clerk')
  assert.equal(result.directory, realpathSync(directory))
  assert.deepEqual(json(join(directory, result.recipe)), recipe)
  for (const path of ['src/main.ts', 'src/manifest.json', 'art/build.ts', 'package.json']) {
    assert.deepEqual(readFileSync(join(directory, path)), readFileSync(join(studio, path)))
  }
  for (const path of ['node_modules', 'dist', 'bun.lock', 'public/models', '.scratch']) {
    assert.ok(!existsSync(join(directory, path)), path)
  }
  assert.match(readFileSync(join(directory, '.gitignore'), 'utf8'), /^\/public\/models\/$/m)
  for (const client of ['.agents', '.claude']) {
    const skillPath = 'skills/naiveit/SKILL.md'
    assert.equal(readFileSync(join(directory, client, skillPath), 'utf8'), readFileSync(skillPath, 'utf8'))
  }
  const skill = readFileSync(join(directory, '.agents/skills/character-direction/SKILL.md'), 'utf8')
  assert.equal(readFileSync(join(directory, '.claude/skills/character-direction/SKILL.md'), 'utf8'), skill)
  assert.equal(json(join(studio, 'src/recipe.json')).defaultActor, 'ken')

  const inspected = JSON.parse(run(directory, 'character', 'inspect', 'desk-clerk'))
  assert.deepEqual(inspected.recipe, recipe)
  assert.equal(inspected.measurements.shoulderWidthMm, 368 * recipe.shoulderScale)
  assert.throws(() => run(directory, 'character', 'inspect', 'courier'), /contains "desk-clerk"/)
  writeFileSync(join(directory, result.recipe), JSON.stringify({ ...recipe, armScale: 2 }))
  assert.throws(() => run(directory, 'character', 'check', 'desk-clerk'), /armScale must be between/)
})

test('invalid character creation inputs leave existing files untouched', (t) => {
  const cwd = temp(t)
  const file = join(cwd, 'keep')
  writeFileSync(file, 'keep me')
  const empty = join(cwd, 'empty')
  mkdirSync(empty)
  symlinkSync(empty, join(cwd, 'link'))
  assert.throws(() => run(cwd, 'character', 'create', 'link', '--no-install'), /empty directory/)
  assert.throws(() => run(cwd, 'character', 'create', 'keep', '--no-install'), /empty directory/)
  assert.throws(() => run(cwd, 'character', 'create', '../escape', '--no-install'), /Character IDs/)
  assert.throws(
    () => run(cwd, 'character', 'create', 'unknown', '--base', 'constructor', '--no-install'),
    /Unknown character base.*courier, clerk, attendant, terrier/,
  )
  assert.equal(readFileSync(file, 'utf8'), 'keep me')
  assert.ok(!existsSync(join(cwd, 'unknown')))
})

test('the toolkit root exposes its courier with the built-in recipe', () => {
  const result = JSON.parse(run(resolve('.'), 'character', 'inspect', 'courier'))
  assert.equal(result.directory, studio)
  assert.deepEqual(result.recipe, json(join(studio, 'src/recipe.json')))
  assert.throws(() => run(resolve('.'), 'character', 'inspect', 'courier', '--no-install'), /Invalid option/)
})

test('attendant is copy-owned with compatible wardrobe slots and an MIT notice', (t) => {
  const cwd = temp(t)
  const created = JSON.parse(run(cwd, 'character', 'create', 'porter', '--base', 'attendant', '--no-install'))
  const recipe = json(join(created.directory, created.recipe))
  assert.equal(recipe.head, 'attendant-face')
  assert.equal(recipe.hair, 'swept-back')
  assert.equal(recipe.outfit, 'station-uniform')
  assert.equal(readFileSync(join(created.directory, 'LICENSE'), 'utf8'), readFileSync('LICENSE', 'utf8'))
  const inspect = () => JSON.parse(run(created.directory, 'character', 'inspect', 'porter'))
  assert.deepEqual(inspect().recipe, recipe)
  const bartender = { ...recipe, head: 'bartender-face', cap: true }
  writeFileSync(join(created.directory, created.recipe), JSON.stringify(bartender))
  assert.deepEqual(inspect().recipe, bartender)
  writeFileSync(
    join(created.directory, created.recipe),
    JSON.stringify({ ...recipe, hair: 'station-uniform' }),
  )
  assert.throws(inspect, /Unknown hair part/)
  writeFileSync(join(created.directory, created.recipe), JSON.stringify({ ...recipe, head: 'cap' }))
  assert.throws(inspect, /Unknown head part/)
  writeFileSync(join(created.directory, created.recipe), JSON.stringify({ ...recipe, ground: 'lawn' }))
  assert.throws(inspect, /Unknown ground: lawn/)
  for (const key of ['head', 'hair', 'outfit']) delete recipe[key]
  writeFileSync(join(created.directory, created.recipe), JSON.stringify(recipe))
  assert.deepEqual(inspect().recipe, recipe)
})

test('a terrier keeps its four-legged recipe and rejects unsupported proportions and comparison', (t) => {
  const cwd = temp(t)
  const { directory, recipe } = JSON.parse(
    run(cwd, 'character', 'create', 'rex', '--base', 'terrier', '--no-install'),
  )
  const path = join(directory, recipe)
  const dog = json(path)
  assert.equal(dog.defaultActor, 'quadruped')
  assert.deepEqual(JSON.parse(run(directory, 'character', 'inspect', 'rex')).recipe, dog)
  assert.throws(() => run(directory, 'character', 'compare', 'rex'), /reference lineup shows people/)
  writeFileSync(path, JSON.stringify({ ...dog, build: 0 }))
  assert.throws(() => run(directory, 'character', 'inspect', 'rex'), /Remove build/)
  writeFileSync(path, JSON.stringify({ ...dog, bodyScale: 1.3 }))
  assert.throws(() => run(directory, 'character', 'check', 'rex'), /bodyScale must be between 0.8 and 1.2/)
})

test('character inspect rejects ground instead of silently ignoring it for a terrier', (t) => {
  const cwd = temp(t)
  const { directory, recipe } = JSON.parse(
    run(cwd, 'character', 'create', 'rex', '--base', 'terrier', '--no-install'),
  )
  const path = join(directory, recipe)
  writeFileSync(path, JSON.stringify({ ...json(path), ground: 'meadow' }))
  assert.throws(
    () => run(directory, 'character', 'inspect', 'rex'),
    /A terrier stands on the boards\. Remove ground from the recipe\./,
  )
})

test('inspect validates build and reports shorter thighs even when Ken opens first', (t) => {
  const { directory, recipe } = JSON.parse(
    run(temp(t), 'character', 'create', 'porter', '--base', 'courier', '--no-install'),
  )
  const path = join(directory, recipe)
  const original = json(path)
  const inspect = () => JSON.parse(run(directory, 'character', 'inspect', 'porter'))
  assert.equal('build' in original, false)
  const baseline = inspect().measurements.thighMm
  for (const defaultActor of ['biped', 'ken']) {
    for (const build of [1.01, -0.01, '0.6', null]) {
      writeFileSync(path, JSON.stringify({ ...original, defaultActor, build }))
      assert.throws(inspect, /build must be between 0 and 1/)
    }
    writeFileSync(path, JSON.stringify({ ...original, defaultActor, build: 0.6 }))
    const result = inspect()
    assert.equal(result.recipe.build, 0.6)
    assert.ok(result.measurements.thighMm < baseline)
  }
})
