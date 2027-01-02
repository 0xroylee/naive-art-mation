import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, type Mesh } from 'three'
import { meadow } from '../packages/puppet/src/meadow.ts'

test('a meadow is lit and coloured like its ground, ends without a wall and rebuilds the same', () => {
  const scene = new Group()
  const options = { tufts: 400, seed: 7, ground: (x: number) => 0.5 * x }
  const field = meadow(scene, options)
  const [turf, blades] = field.group.children as [Mesh, Mesh]
  const { position, normal, color, flex } = blades.geometry.attributes

  // Per-blade normals would light each blade on its own and hide shadows cast on the field.
  for (let i = 0; i < normal.count; i++) {
    assert(Math.hypot(normal.getX(i) + 0.4472, normal.getY(i) - 0.8944, normal.getZ(i)) < 1e-3)
  }

  // Roots with another pigment than the turf make the grass look pasted on.
  const pigment = turf.geometry.attributes.color
  const hue = pigment.getY(0) / pigment.getX(0)
  let tallest = 0
  let atRim = 0
  for (let i = 0; i < flex.count; i++) {
    if (flex.getX(i) === 0) assert(Math.abs(color.getY(i) / color.getX(i) - hue) < 1e-3)
    tallest = Math.max(tallest, flex.getX(i))
    if (Math.hypot(position.getX(i), position.getZ(i)) > 3.8) atRim = Math.max(atRim, flex.getX(i))
  }

  // Full-height blades at the rim would end the patch in a wall.
  assert(tallest > 0.15)
  assert(atRim < tallest / 4)

  // A film or a seek rebuilds the page, so the same seed must give the same field.
  const again = meadow(new Group(), options)
  assert.deepEqual((again.group.children[1] as Mesh).geometry.attributes.position.array, position.array)
  assert.equal(field.spots.length, 16)

  field.dispose()
  again.dispose()
  assert.equal(scene.children.length, 0)
})

test('a dense meadow keeps both faces of the grass past the 16-bit index limit', () => {
  const field = meadow(new Group(), { tufts: 8000 })
  const { geometry } = field.group.children[1] as Mesh
  const vertices = geometry.attributes.position.count
  assert(vertices > 65535)
  const indices = geometry.index!.array
  const seen = new Uint8Array(vertices)
  for (let i = 0; i < indices.length / 2; i += 3) {
    const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]]
    assert(a !== b && a !== c && b !== c)
    assert(a < vertices && b < vertices && c < vertices)
    seen[a] = seen[b] = seen[c] = 1
    const end = indices.length - 1 - i
    assert(a === indices[end] && b === indices[end - 1] && c === indices[end - 2])
  }
  assert(seen.every(Boolean), 'late blades and flowers must be connected to the field')
  field.dispose()
})
