import { strict as assert } from 'node:assert'
import { Scene, Quaternion, Vector3, Matrix4 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import '../art/build'
import { bind } from '../src/stage'
import { tell, result, launch, landing } from '../src/script'

assert.equal(result(tell - 1), 'mishap')
assert.equal(result(tell), 'serve')
const scene = new Scene()
const loader = new GLTFLoader()
const [actor, props] = await Promise.all(
  ['bartender', 'props'].map(
    async (name) =>
      (await loader.parseAsync(await Bun.file('public/models/' + name + '.glb').arrayBuffer(), '')).scene,
  ),
)
const rig = bind(scene, actor, props)
const tip = new Vector3(),
  point = new Vector3()
function snapshot(time: number, input: number) {
  rig.pose(time, input)
  scene.updateMatrixWorld()
  const data: number[] = []
  scene.traverse((part) => data.push(Number(part.visible), ...part.matrixWorld.elements))
  for (const { hand, cuff, contact } of [rig.left, rig.right]) {
    const active = hand.children.filter((o) => o.visible)
    assert.equal(active.length, 1)
    const [pose] = active
    pose.getObjectByName(pose.name + 'Socket')!.getWorldPosition(point)
    cuff.localToWorld(tip.set(0, 0.022, 0))
    assert(tip.distanceTo(point) < 1e-4)
    pose.getObjectByName(pose.name + 'Target')!.getWorldPosition(point)
    assert(point.distanceTo(contact) < 1e-4)
  }
  const age = time - Math.max(tell, input)
  if (age < launch) assert(rig.right.contact.distanceTo(rig.tin.position) < 1e-4)
  if (time < 1330) assert(rig.left.contact.distanceTo(rig.bottle.position) < 1e-4)
  if (age >= landing && age <= 1620) assert(rig.left.contact.distanceTo(rig.tin.position) < 1e-4)
  if (age >= 816 && age < 1110) assert(rig.right.contact.distanceTo(rig.cherry.position) < 1e-4)
  if (age >= 1630) {
    if (input < tell) {
      rig.head.localToWorld(point.set(0.049, 0.364, 0.066))
      assert(rig.lid.position.distanceTo(point) < 1e-4)
      rig.head.localToWorld(point.set(0, 0.103, 0.17))
      assert(rig.wet.visible)
    } else {
      rig.tin.localToWorld(point.set(0.019, 0.11, 0.008))
      assert(!rig.wet.visible)
      assert(rig.tin.getObjectByName('nectar')!.visible)
    }
    assert(rig.cherry.position.distanceTo(point) < 1e-4)
  }
  assert(data.every(Number.isFinite))
  return data
}

for (const type of [Vector3, Quaternion, Matrix4]) {
  type.prototype.clone = () => {
    throw Error('Unexpected clone during posing')
  }
}
for (const input of [240, 2350]) {
  // Catch pose swaps and jumps between free flight, the head and the counter.
  for (const prop of [rig.tin, rig.lid, rig.cherry]) {
    for (const boundary of [
      1650,
      ...[launch, 645, landing, 1110, 1440, 1630].map((age) => age + Math.max(input, tell)),
    ]) {
      rig.pose(boundary - 0.001, input)
      point.copy(prop.position)
      const before = new Quaternion().copy(prop.quaternion)
      rig.pose(boundary, input)
      assert(prop.position.distanceTo(point) < 1e-4)
      assert(before.angleTo(prop.quaternion) < 1e-4)
    }
  }
  const samples = Array.from({ length: 481 }, (_, i) => snapshot(i * 10, input))
  for (let i = 480; i >= 0; i--) assert.deepEqual(snapshot(i * 10, input), samples[i])
}
console.log('Mirrored contacts, cuffs and reverse seeks passed.')
