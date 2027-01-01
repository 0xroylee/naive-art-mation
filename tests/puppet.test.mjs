import assert from 'node:assert/strict'
import test from 'node:test'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { alignSockets, bindRig, disposePuppet, paintCast, socket } from '../packages/puppet/src/index.ts'

function puppet() {
  const root = new Group()
  const arm = new Mesh(new BoxGeometry(0.5, 0.1, 0.1), new MeshStandardMaterial())
  arm.name = 'arm'
  arm.position.set(0.25, 1, 0)
  root.add(arm)
  return { root, arm }
}

test('rig preserves metre-scale rest transforms and aligns a prop through motion', () => {
  const { root, arm } = puppet()
  root.position.set(-1, 0.2, 1)
  root.rotation.y = Math.PI / 4
  const rest = arm.getWorldPosition(new Vector3())
  const rig = bindRig(root, {
    Shoulder: { at: [0, 1, 0], parts: [] },
    Hand: { parent: 'Shoulder', at: [0.5, 0, 0], parts: ['arm'] },
  })
  assert.equal(rig.part('arm'), arm)
  assert.throws(() => rig.joint('hand'), /hand/)
  assert(arm.getWorldPosition(new Vector3()).distanceTo(rest) < 1e-8)
  const grip = socket(rig.joint('Hand'), [0, 0, 0], [0, 1, 2])
  const prop = new Group()
  const stage = new Group()
  stage.rotation.x = 0.4
  stage.add(prop)
  const contact = socket(prop, [0.2, 0.25, 0], [0, -1, 0])
  for (const angle of [0, 0.4, Math.PI / 2]) {
    rig.joint('Shoulder').rotation.z = angle
    alignSockets(prop, contact, grip)
    contact.updateWorldMatrix(true, false)
    assert(contact.matrixWorld.elements.every((n, i) => Math.abs(n - grip.matrixWorld.elements[i]) < 1e-8))
  }
  assert(grip.getWorldPosition(new Vector3()).distanceTo(new Vector3(-1, 1.7, 1)) < 1e-8)
})

test('paint stays stable and the final painted material releases the shared grain even when disabled', () => {
  const first = puppet()
  const last = puppet()
  const stage = new Group()
  stage.add(first.root, last.root)
  paintCast(first.root)
  const toggle = paintCast(last.root)
  const material = last.arm.material
  const grain = material.map
  assert(grain?.isDataTexture)
  assert.equal(first.arm.material.map, grain)
  const color = material.color.clone()
  toggle(false)
  assert.equal(material.bumpMap, null)
  toggle(true)
  assert.equal(material.map, grain)
  assert(material.color.equals(color))
  toggle(false)
  last.root.add(last.arm.clone())
  const freed = []
  for (const resource of [material, last.arm.geometry, grain]) {
    resource.addEventListener('dispose', () => freed.push(resource))
  }
  disposePuppet(first.root)
  assert.equal(first.root.parent, null)
  assert.equal(freed.length, 0)
  disposePuppet(last.root)
  assert.equal(freed.length, 3)
  assert.equal(new Set(freed).size, 3)
})

test('finish changes preserve authored hues and restore classic paint even while grain is hidden', () => {
  const { root, arm } = puppet()
  const material = arm.material
  material.name = 'limewood'
  material.roughness = 0.47
  const authored = material.color.clone()
  const toggle = paintCast(root, { finish: 'natural' })
  assert.equal(material.roughness, 0.47)
  assert(material.color.equals(authored))
  const natural = arm.geometry.attributes.uv.array.slice()
  toggle(false)
  toggle.setFinish('classic')
  assert.equal(material.map, null)
  assert(!material.color.equals(authored))
  const classic = arm.geometry.attributes.color.array.slice()
  toggle.setFinish('weathered')
  assert.notDeepEqual(arm.geometry.attributes.color.array, classic)
  toggle.setFinish('classic')
  assert.deepEqual(arm.geometry.attributes.color.array, classic)
  toggle.setFinish('natural')
  toggle(true)
  assert(material.map)
  assert.deepEqual(arm.geometry.attributes.uv.array, natural)
  disposePuppet(root)
})

test('polished hardware stays smoother than worn leather across wardrobe finish changes', () => {
  const { root, arm } = puppet()
  const strap = puppet().arm
  root.add(strap)
  arm.material.name = 'brass'
  strap.material.name = 'leather'
  const toggle = paintCast(root, { materials: { brass: 'polished', leather: 'worn' } })
  for (const finish of ['tempera', 'natural']) {
    toggle.setFinish(finish)
    assert(arm.material.roughness < strap.material.roughness)
    assert(arm.material.bumpScale < strap.material.bumpScale)
  }
  disposePuppet(root)
})

test('weathering highlights exposed corners and darkens the same corners inside a recess', () => {
  for (const inside of [true, false]) {
    const { root, arm } = puppet()
    const indices = arm.geometry.index.array
    if (inside) indices.reverse()
    const toggle = paintCast(root)
    const shades = arm.geometry.attributes.color
    const before = shades.getX(0)
    toggle.setFinish('weathered')
    assert(inside ? shades.getX(0) < before : shades.getX(0) > before)
    disposePuppet(root)
  }
})

for (const [reason, invalid, expected] of [
  ['model root as part', { parts: ['actor'] }, /root/i],
  ['missing parent', { parent: 'Absent' }, /Absent/],
  ['parent cycle', { parent: 'Invalid' }, /cycle/],
]) {
  test('rig rejects ' + reason + ' without mutating the model', () => {
    const { root, arm } = puppet()
    root.name = 'actor'
    const stage = new Group()
    stage.add(root)
    assert.throws(
      () =>
        bindRig(root, {
          Shoulder: { at: [0, 1, 0], parts: ['arm'] },
          Invalid: { at: [0, 0, 0], parts: [], ...invalid },
        }),
      expected,
    )
    assert.equal(root.parent, stage)
    assert.equal(root.children.length, 1)
    assert.equal(root.children[0], arm)
    assert.equal(arm.parent, root)
  })
}
