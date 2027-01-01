import { Database } from 'bun:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import sharp from 'sharp'
import { temp, run, json } from './helpers.mjs'
test('art is validated and prepared without publishing original references', async (t) => {
  const game = temp(t)
  run(game, 'create', '.', '--2d', '--no-install')
  for (const ext of ['svg', 'png', 'webp']) {
    const src = resolve('examples/buddy.svg')
    const path = ext === 'svg' ? src : join(game, 'test.' + ext)
    if (ext !== 'svg') await sharp(src).toFile(path)
    const meta = JSON.parse(run(game, 'asset', 'inspect', path))
    assert.deepEqual([meta.width, meta.height], [200, 200])
    run(game, 'asset', 'import', path)
    const { url, kind } = json(join(game, 'src/player.json'))
    assert.equal(kind, 'image')
    assert.ok(existsSync(join(game, 'public', url)))
    assert.doesNotMatch(url, /svg$/)
  }
  const old = readFileSync(join(game, 'src/player.json'), 'utf8')
  writeFileSync(join(game, 'fake.png'), 'no pixels')
  assert.throws(() => run(game, 'asset', 'import', 'fake.png'))
  assert.equal(readFileSync(join(game, 'src/player.json'), 'utf8'), old)
})
test('Sculta compiles the full named scene and imports without losing the other parts', (t) => {
  const game = temp(t)
  run(game, 'create', '.', '--3d', '--no-install')
  run(game, 'model', resolve('examples/bumble.sculta'), '--out', 'bee.glb')
  const result = JSON.parse(run(game, 'asset', 'inspect', 'bee.glb'))
  assert.equal(result.meshes, 4)
  assert.equal(result.parts.length, 6)
  assert.ok(result.boundsMeters.every((n) => n > 0.1 && n < 0.3))
  assert.ok(result.triangles > 100 && result.materials >= 3)
  assert.deepEqual(result.animations, [])
  run(game, 'asset', 'import', 'bee.glb')
  assert.equal(json(join(game, 'src/player.json')).kind, 'glb')
  writeFileSync(join(game, 'bad.glb'), readFileSync(join(game, 'bee.glb')).subarray(0, 120))
  assert.throws(() => run(game, 'asset', 'inspect', 'bad.glb'), /GLB/)
})

test('a competing player import cannot publish until the previous writer finishes', (t) => {
  const game = temp(t)
  run(game, 'create', '.', '--2d', '--no-install')
  const first = resolve('examples/buddy.svg')
  const second = join(game, 'other.svg')
  writeFileSync(
    second,
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle r="8"/></svg>',
  )
  const { player } = JSON.parse(run(game, 'asset', 'import', first))
  const manifest = join(game, 'src/player.json')
  const assets = join(game, 'public/assets')
  const before = readdirSync(assets)
  mkdirSync(join(game, '.scratch'), { recursive: true })
  const writer = new Database(join(game, '.scratch/player-import.sqlite'))
  try {
    writer.run('BEGIN IMMEDIATE')
    assert.throws(() => run(game, 'asset', 'import', second), /import in progress/)
    assert.deepEqual(json(manifest), player)
    assert.deepEqual(readdirSync(assets), before)
  } finally {
    writer.close()
  }
  run(game, 'asset', 'import', second)
  run(game, 'asset', 'import', first)
  assert.deepEqual(json(manifest), player)
  assert.deepEqual(readdirSync(assets), before)
})
