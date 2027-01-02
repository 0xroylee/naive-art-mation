import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three'
import { budgetPixelRatio, rigidBatch } from '../packages/puppet/src/index.ts'

const position = (mesh: InstancedMesh, index: number) => {
  const matrix = new Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new Vector3().setFromMatrixPosition(matrix.premultiply(mesh.matrixWorld)).toArray()
}

test('reusing a pose rig keeps each actor’s planted feet and visible attachments through seeks', () => {
  const parent = new Group()
  parent.position.x = 42
  const foot = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const prop = foot.clone()
  prop.material = foot.material.clone()
  function actor(length: number) {
    const hip = new Group()
    hip.position.y = length
    const hand = new Group()
    hand.position.x = length
    hand.add(prop.clone())
    for (const x of [-1, 1]) {
      const shoe = foot.clone()
      shoe.position.set(x, -length, 0)
      hip.add(shoe)
    }
    hip.add(hand)
    return { hip, hand }
  }
  const small = actor(1)
  const tall = actor(3)
  const batch = rigidBatch(parent, [small.hip, tall.hip], 3)
  assert(batch)
  const [feet, props] = parent.children as InstancedMesh[]
  const sample = (offset: number) => {
    batch.begin()
    small.hip.position.x = offset
    small.hand.visible = true
    batch.add(small.hip)
    small.hip.position.x += 4
    small.hand.visible = false
    batch.add(small.hip)
    tall.hip.position.x = offset + 10
    tall.hip.rotation.y = Math.PI / 2
    batch.add(tall.hip)
    batch.end()
    parent.updateMatrixWorld()
    assert.equal(feet.count, 6)
    assert.equal(props.count, 2)
    assert.deepEqual(position(feet, 0), [41 + offset, 0, 0])
    assert.deepEqual(position(feet, 3), [47 + offset, 0, 0])
    assert.deepEqual(position(feet, 5), [52 + offset, 0, -1])
    assert.deepEqual(position(props, 0), [43 + offset, 1, 0])
    assert.deepEqual(position(props, 1), [52 + offset, 3, -3])
    assert(feet.boundingSphere?.containsPoint(new Vector3(offset - 1, 0, 0)))
  }
  sample(1)
  feet.computeBoundingBox()
  sample(-100)
  assert(feet.boundingBox!.max.x < -80)
  batch.begin()
  batch.end()
  assert(parent.children.every((child) => !child.visible))
  sample(1)
})

test('shadow, layer and paint variants stay independent and disposing one crowd leaves borrowed assets live', () => {
  const host = new Group()
  const root = new Group()
  const map = new Texture()
  const base = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map }))
  const shadow = base.clone()
  shadow.castShadow = true
  const layer = shadow.clone()
  layer.layers.set(2)
  const painted = layer.clone()
  painted.material = base.material.clone()
  root.add(base, shadow, layer, painted)
  const batch = rigidBatch(host, [root], 1)
  assert(batch)
  batch.begin()
  batch.add(root)
  assert.throws(() => batch.add(root), RangeError)
  batch.end()
  const meshes = host.children as InstancedMesh[]
  assert.deepEqual(
    meshes.map((m) => [m.castShadow, m.layers.mask, m.material === base.material]),
    [
      [false, 1, true],
      [true, 1, true],
      [true, 4, true],
      [true, 4, false],
    ],
  )
  let disposed = 0
  for (const mesh of meshes) mesh.addEventListener('dispose', () => disposed++)
  for (const asset of [map, base.material, painted.material, base.geometry]) {
    asset.addEventListener('dispose', () => assert.fail('disposed borrowed asset'))
  }
  batch.dispose()
  batch.dispose()
  assert.equal(disposed, 4)
  assert.equal(host.children.length, 0)
  assert.equal(root.children.length, 4)
})

test('unsupported parts leave even the supported actors available for ordinary rendering', () => {
  const parent = new Group()
  const actor = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const transparent = actor.clone()
  transparent.material = new MeshStandardMaterial({ transparent: true })
  for (const part of [new SkinnedMesh(), new Mesh(actor.geometry, new ShaderMaterial()), transparent]) {
    assert.equal(rigidBatch(parent, [actor, part], 1), null)
    assert.equal(parent.children.length, 0)
    assert.equal(actor.parent, null)
    assert.equal(part.parent, null)
  }
})

test('off-centre attachments stay inside crowd culling bounds through shear and seeks', () => {
  const host = new Group()
  const actor = new Group()
  const part = new Mesh(new BoxGeometry().translate(7, -2, 1), new MeshStandardMaterial())
  actor.add(part)
  const batch = rigidBatch(host, [actor], 3)
  assert(batch)
  const mesh = host.children[0] as InstancedMesh
  const vertices = part.geometry.getAttribute('position')
  for (const offsets of [[-60, 0, 35], [], [200]]) {
    batch.begin()
    for (const x of offsets) {
      actor.position.x = x
      actor.scale.set(1 + Math.abs(x) / 10, 1, 2)
      part.rotation.z = Math.PI / 4
      batch.add(actor)
    }
    batch.end()
    assert.equal(mesh.boundingSphere?.isEmpty(), !offsets.length)
    for (let i = 0; i < offsets.length; i++) {
      const matrix = new Matrix4()
      mesh.getMatrixAt(i, matrix)
      for (let j = 0; j < vertices.count; j++) {
        const point = new Vector3().fromBufferAttribute(vertices, j).applyMatrix4(matrix)
        assert(mesh.boundingSphere?.containsPoint(point))
      }
    }
  }
  batch.dispose()
})

test('changing scales, pivots and manual matrices on a reused template cannot leave stale attachments', () => {
  const host = new Group()
  const root = new Group()
  const arm = new Group()
  const hand = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const prop = hand.clone()
  prop.position.set(0.07, -0.012, 1.2)
  hand.add(prop)
  arm.add(hand)
  root.add(arm)
  root.scale.set(1.1, 3, 0.8)
  root.rotation.set(0.2, -0.3, 0.5)
  const batch = rigidBatch(host, [root], 1)
  assert(batch)
  const mesh = host.children[0] as InstancedMesh
  for (const t of [1, 2, 3, 0, 1]) {
    arm.matrixAutoUpdate = t !== 2
    arm.matrix.makeShear(0.1, 0, 0, 0, 0, 0)
    arm.rotation.z = t * 0.3
    arm.visible = t !== 0
    hand.position.set(t, -0.3, 0.2)
    hand.scale.set(1.2, 0.9, t + 1)
    hand.pivot = t === 3 ? new Vector3(1, 1, 0) : null
    batch.begin()
    batch.add(root)
    batch.end()
    const local = hand.matrix.clone()
    const world = prop.matrixWorld.clone()
    root.updateMatrixWorld(true)
    assert(local.equals(hand.matrix))
    assert(world.equals(prop.matrixWorld))
    assert.equal(mesh.count, arm.visible ? 2 : 0)
    if (arm.visible)
      assert.deepEqual(mesh.instanceMatrix.array.slice(16, 32), new Float32Array(prop.matrixWorld.elements))
  }
  batch.dispose()
})

test('interleaved shared poses keep their own props, precision and placements until refreshed', () => {
  const host = new Group()
  const actor = new Group()
  const body = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const arm = new Group()
  const prop = body.clone()
  prop.position.x = 0.125
  arm.add(prop)
  actor.add(body, arm)
  actor.position.x = 1e9 + 0.25
  const batch = rigidBatch(host, [actor], 3)
  assert(batch)
  const mesh = host.children[0] as InstancedMesh
  const holding = batch.capture(actor)
  actor.position.x += 2
  arm.visible = false
  const empty = batch.capture(actor)
  const placement = new Matrix4().makeTranslation(-1e9, 0, 0)
  assert.throws(() => holding.add(placement), /begin/)
  batch.begin()
  holding.add(placement)
  empty.add(placement)
  holding.add(placement.setPosition(-1e9 + 4, 0, 0))
  assert.throws(() => batch.add(actor), RangeError)
  batch.end()
  assert.equal(mesh.count, 5)
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((i) => position(mesh, i)[0]),
    [0.25, 0.375, 2.25, 4.25, 4.375],
  )
  holding.refresh()
  actor.position.x = 0
  arm.visible = true
  empty.refresh()
  batch.begin()
  empty.add(placement.makeRotationZ(Math.PI / 2))
  holding.add(placement.makeTranslation(-1e9, 0, 0))
  batch.end()
  assert.equal(mesh.count, 3)
  assert.equal(position(mesh, 1)[1], 0.125)
  assert.equal(position(mesh, 2)[0], 2.25)
  batch.dispose()
  assert.throws(() => empty.refresh(), /disposed/)
  assert.throws(() => holding.add(placement))
})

test('custom world updates and traversal still control which parts are captured', () => {
  const host = new Group()
  const actor = new Group()
  const part = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  actor.add(part, part.clone())
  const batch = rigidBatch(host, [actor], 2)
  assert(batch)
  part.updateMatrixWorld = function (force) {
    this.position.x++
    Mesh.prototype.updateMatrixWorld.call(this, force)
  }
  actor.traverseVisible = (visit) => visit(part)
  batch.begin()
  batch.add(actor)
  batch.capture(actor).add(new Matrix4())
  batch.end()
  const mesh = host.children[0] as InstancedMesh
  assert.equal(mesh.count, 2)
  assert.equal(position(mesh, 0)[0], 1)
  assert.equal(position(mesh, 1)[0], 2)
  batch.dispose()
})

test('animation LOD holds only distant joints while keeping placements, near actors and seeks current', () => {
  const scene = new Group()
  const root = new Group()
  const hand = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  root.add(hand)
  const batch = rigidBatch(scene, [root], 2)!
  const lod = batch.lod({ distance: 8, fps: 15 })
  const mesh = scene.children[0] as InstancedMesh
  const updates: number[] = []
  function frame(ms: number, x = 10, distance = 9) {
    batch.begin()
    root.position.x = x
    const ran = lod.add(0, root, ms, distance, (t) => {
      updates.push(t)
      hand.position.y = t
    })
    root.position.x = -5
    assert(
      lod.add(1, root, ms, 1, (t) => {
        hand.position.y = -1 - t
      }),
    )
    batch.end()
    assert.equal(mesh.count, 2)
    assert.deepEqual(position(mesh, 0), [x, updates.at(-1), 0])
    assert.deepEqual(position(mesh, 1), [-5, -1 - ms, 0])
    return ran
  }
  for (let i = 0; i < 60; i++) frame(Math.round((i * 1000) / 60))
  assert.equal(updates.length, 15)
  assert(frame(1000))
  assert(!frame(1005))
  assert(frame(1010, 11))
  assert(frame(1015, 11, 7))
  assert(frame(1011, 11))
  assert(!frame(1012, 11))
  lod.reset()
  assert(frame(1013, 11))
  batch.dispose()
  assert.throws(() => batch.lod({ distance: 1, fps: 1 }), /disposed/)
  assert.throws(() => lod.add(0, root, 1014, 9, () => {}), /begin|disposed/)
})

test('reordering actors, skipping a frame or hiding parts never replays another actor’s matrices', () => {
  const scene = new Group()
  const root = new Group()
  const part = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const prop = part.clone()
  prop.material = part.material.clone()
  root.add(part, prop)
  const batch = rigidBatch(scene, [root], 3)!
  const lod = batch.lod({ distance: 8, fps: 10 })
  const [bodies, props] = scene.children as InstancedMesh[]
  function frame(order: number[], ms: number, hideFirst = false) {
    batch.begin()
    const refreshed = order.map((id) =>
      lod.add(id, root, ms, id === 0 ? 1 : 12, () => {
        part.position.x = id + 1
        prop.position.x = id + 10
        prop.visible = id !== 0 || !hideFirst
      }),
    )
    batch.end()
    assert.equal(bodies.count, order.length)
    assert.deepEqual(
      order.map((_, i) => position(bodies, i)[0]),
      order.map((id) => id + 1),
    )
    const visible = order.filter((id) => id !== 0 || !hideFirst)
    assert.equal(props.count, visible.length)
    assert.deepEqual(
      visible.map((_, i) => position(props, i)[0]),
      visible.map((id) => id + 10),
    )
    return refreshed
  }
  assert.deepEqual(frame([0, 1, 2], 0), [true, true, true])
  assert.deepEqual(frame([0, 1, 2], 1), [true, false, false])
  assert.deepEqual(frame([0, 1, 2], 2, true), [true, true, true])
  assert.deepEqual(frame([2, 1, 0], 3), [true, true, true])
  frame([2, 1], 4)
  frame([], 5)
  assert.deepEqual(frame([2, 1], 6), [true, true])
  assert.deepEqual(frame([2, 1], 40), [false, true])
  batch.dispose()
})

test('invalid or duplicate LOD ids fail before consuming a slot', () => {
  const root = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  const batch = rigidBatch(new Group(), [root], 2)!
  assert.throws(() => batch.lod({ distance: 0, fps: 15 }), RangeError)
  assert.throws(() => batch.lod({ distance: 10, fps: NaN }), RangeError)
  const lod = batch.lod({ distance: 10, fps: 15 })
  batch.begin()
  const add = (id: number, d = 15) => lod.add(id, root, 0, d, () => {})
  assert.throws(() => add(2), RangeError)
  assert.throws(() => add(1, -1), RangeError)
  add(0)
  assert.throws(() => add(0), /Duplicate/)
  add(1)
  batch.end()
  batch.dispose()
})

test('a crowded batch still receives shadows and restores its original casters on export or shrink', () => {
  const scene = new Group()
  const actor = new Group()
  const body = new Mesh(new BoxGeometry(), new MeshStandardMaterial())
  body.castShadow = true
  const prop = body.clone()
  prop.castShadow = false
  prop.receiveShadow = true
  actor.add(body, body.clone(), prop)
  assert.throws(() => rigidBatch(scene, [actor], 3, { shadowActorLimit: -1 }), RangeError)
  const batch = rigidBatch(scene, [actor], 3, { shadowActorLimit: 2 })!
  const [bodies, props] = scene.children as InstancedMesh[]
  const pose = batch.capture(actor)
  const lod = batch.lod({ distance: 2, fps: 10 })
  function frame(ms: number, packed: boolean, capture = false) {
    batch.begin()
    batch.add(actor)
    const updated = lod.add(0, actor, ms, 5, () => {})
    if (packed) pose.add(new Matrix4().makeTranslation(2, 0, 0))
    batch.end({ capture })
    assert.equal(bodies.count, packed ? 6 : 4)
    assert.equal(props.count, packed ? 3 : 2)
    assert.equal(bodies.receiveShadow, false)
    assert.equal(props.receiveShadow, true)
    assert.equal(props.castShadow, false)
    assert.equal(body.castShadow, true)
    return updated
  }
  frame(0, false)
  assert(bodies.castShadow)
  assert.equal(frame(1, true), false)
  assert(!bodies.castShadow)
  frame(2, true, true)
  assert(bodies.castShadow)
  frame(3, true)
  assert(!bodies.castShadow)
  frame(4, false)
  assert(bodies.castShadow)
  batch.dispose()
})

test('a high-DPI budget preserves native detail on small screens and full resolution on export', () => {
  const screen = { width: 1600, height: 900, pixelRatio: 2, maxPixels: 2400 * 1350 }
  assert.equal(budgetPixelRatio(screen), 1.5)
  assert.equal(budgetPixelRatio({ ...screen, capture: true }), 2)
  assert.equal(budgetPixelRatio({ ...screen, width: 360, height: 800 }), 2)
  assert.equal(budgetPixelRatio({ ...screen, width: 3840, height: 2160 }), 1)
  assert.equal(budgetPixelRatio({ ...screen, pixelRatio: 0.75 }), 0.75)
  assert.throws(() => budgetPixelRatio({ ...screen, maxPixels: 0 }), RangeError)
  assert.throws(() => budgetPixelRatio({ ...screen, width: NaN }), RangeError)
})
