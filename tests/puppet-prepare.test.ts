import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BoxGeometry,
  BufferGeometry,
  Camera,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Scene,
  type WebGLRenderer,
} from 'three'
import { carveParts, disposePuppet, rigidBatch, warmShaders } from '../packages/puppet/src/index.ts'

test('only identical painted carvings share a crowd draw and each geometry releases once', async () => {
  const red = { name: 'coat', width: 2, color: [1, 0, 0] }
  const parts = [red, { ...red, name: 'collar' }, { ...red, width: 3 }, { ...red, color: [0, 0, 1] }, red]
  const geometries = await carveParts(
    parts,
    (part) => ({ positions: [part.width], colors: [...part.color] }),
    (name, guide) => {
      const geometry = new BoxGeometry(guide.positions[0], 1, 1)
      geometry.name = name
      const colors = Array(geometry.getAttribute('position').count).fill(guide.colors).flat()
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
      return geometry
    },
    { budgetMs: 0 },
  )
  assert.equal(geometries[0], geometries[4])
  assert.equal(geometries[1].name, 'collar')
  geometries[2].computeBoundingBox()
  assert.equal(geometries[2].boundingBox!.max.x, 1.5)
  assert.equal(geometries[3].getAttribute('color').getZ(0), 1)

  const host = new Group()
  const material = new MeshBasicMaterial({ vertexColors: true })
  const actors = geometries.map((geometry) => new Mesh(geometry, material))
  const crowd = rigidBatch(host, actors, actors.length)!
  crowd.begin()
  for (const actor of actors) crowd.add(actor)
  crowd.end()
  assert.equal(host.children.length, 4)
  crowd.dispose()
  let disposed = 0
  for (const geometry of new Set(geometries)) geometry.addEventListener('dispose', () => disposed++)
  disposePuppet(new Group().add(...actors))
  assert.equal(disposed, 4)
})

test('a failed carving releases earlier shared outputs without discarding the source', async () => {
  const source = new Mesh()
  const failed = new Mesh()
  failed.name = 'invalid'
  let disposed = 0
  source.geometry.addEventListener('dispose', () => assert.fail('source disposed'))
  await assert.rejects(
    carveParts(
      [source, failed, source],
      () => ({ material: 'coat' }),
      (name) => {
        if (name === 'invalid') throw Error('missing pattern')
        const geometry = new BufferGeometry()
        geometry.addEventListener('dispose', () => disposed++)
        return geometry
      },
    ),
    /missing pattern/,
  )
  assert.equal(disposed, 1)
})

test('pressing play before or during shader warmup skips queued targets', async () => {
  const scene = new Scene()
  const camera = new Camera()
  const targets = [new Group(), new Group()]
  targets[0].visible = false
  for (const immediate of [true, false]) {
    const controller = new AbortController()
    let compiled = 0
    const renderer: Pick<WebGLRenderer, 'compileAsync'> = {
      async compileAsync(object, view, destination) {
        assert.equal(object, targets[0])
        assert.equal(view, camera)
        assert.equal(destination, scene)
        compiled++
        controller.abort()
        return object
      },
    }
    const done = warmShaders(renderer, camera, scene, { targets, signal: controller.signal })
    if (immediate) controller.abort()
    await done
    assert.equal(compiled, immediate ? 0 : 1)
    assert.equal(targets[0].visible, false)
  }
})
