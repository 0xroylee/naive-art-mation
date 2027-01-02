import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { json, run, temp } from './helpers.mjs'

// Local integration check with Blender and Chromium installed.
test('changing the proof style keeps the saved puppet and its articulated game export intact', {
  timeout: 180000,
}, (t) => {
  const { directory, recipe } = JSON.parse(
    run(temp(t), 'character', 'create', 'porter', '--base', 'attendant'),
  )
  const path = join(directory, recipe)
  const saved = {
    ...json(path),
    head: 'bartender-face',
    headScale: 1.09,
    cap: true,
    build: 0.65,
    style: 'clay',
  }
  writeFileSync(path, JSON.stringify(saved))
  const proof = JSON.parse(run(directory, 'character', 'proof', 'porter', '--style', 'felt'))
  assert.equal(proof.style, 'felt')
  assert.equal(JSON.parse(run(directory, 'asset', 'inspect', proof.image)).format, 'png')
  const { model, style } = JSON.parse(
    run(directory, 'character', 'export', 'porter', '--out', 'game/porter.glb'),
  )
  assert.equal(style, 'clay')
  assert.equal(model, join(directory, 'game/porter.glb'))
  assert.deepEqual(json(path), saved)
  const bytes = readFileSync(model)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  function children(name) {
    return gltf.nodes.find((node) => node.name === name).children.map((i) => gltf.nodes[i].name)
  }
  assert.ok(children('handL').includes('gripL'))
  assert.ok(children('head').includes('capMount'))
  assert.ok(children('capMount').length)
  assert.ok(children('pupilL').includes('irisL'), 'gaze control lost the replacement eye')
  assert.ok(!gltf.nodes.some((node) => node.name === 'contactL'), 'hidden parcel leaked into export')
  assert.throws(
    () => run(directory, 'character', 'export', 'porter', '--out', model, '--style', 'unknown'),
    /Unknown character style/,
  )
  assert.deepEqual(readFileSync(model), bytes)
})
