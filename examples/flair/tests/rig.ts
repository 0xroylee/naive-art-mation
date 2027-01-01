import { strict as assert } from 'node:assert'
import { Scene, Mesh, Quaternion, Vector3, Matrix4 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import '../art/build'
import { bind } from '../src/stage'
import { tell, result, launch, landing, pass, beatsFor, takesFor } from '../src/script'

import { decodeRecipe, encodeRecipe, defaultRecipe, type Recipe } from '../src/recipe'
import { paintCast } from '../src/paint'

assert.deepEqual(decodeRecipe(''), defaultRecipe)
for (const hash of [
  '#v1.blue.cherry.normal',
  '#v1.emerald.lemon.early',
  '#v1.emerald.cherry.fast',
  '#v1.burgundy.olive.late.',
  '#v2.emerald.cherry.normal',
])
  assert.equal(decodeRecipe(hash), null)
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
paintCast(actor)
paintCast(props)
const jacket = actor.getObjectByName('jacket') as Mesh
assert(jacket instanceof Mesh && !Array.isArray(jacket.material))
const pigment = jacket.material.color.getHex()
const grain = jacket.material.map
assert(grain)
const rig = bind(scene, actor, props)
const tip = new Vector3(),
  point = new Vector3()
function snapshot(time: number, input: number, recipe: Recipe) {
  rig.pose(time, input, recipe)
  const cue = beatsFor(recipe).tell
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
  const age = time - Math.max(cue, input)
  if (age < launch) assert(rig.right.contact.distanceTo(rig.tin.position) < 1e-4)
  if ((time * tell) / cue < 1330) assert(rig.left.contact.distanceTo(rig.bottle.position) < 1e-4)
  if (age >= landing && age <= 1620) assert(rig.left.contact.distanceTo(rig.tin.position) < 1e-4)
  if (age >= 816 && age < 1110) assert(rig.right.contact.distanceTo(rig.garnish.position) < 1e-4)
  if (age >= 1630) {
    if (input < cue) {
      rig.head.localToWorld(point.set(0.049, 0.364, 0.066))
      assert(rig.lid.position.distanceTo(point) < 1e-4)
      rig.head.localToWorld(
        recipe.garnish === 'olive' ? point.set(0.054, 0.18, 0.15) : point.set(0, 0.103, 0.17),
      )
      assert(rig.wet.visible)
    } else {
      rig.tin.localToWorld(point.set(0.019, 0.11, 0.008))
      assert(!rig.wet.visible)
      assert(rig.tin.getObjectByName('nectar')!.visible)
    }
    assert(rig.garnish.position.distanceTo(point) < 1e-4)
  }
  assert(data.every(Number.isFinite))
  return data
}

for (const type of [Vector3, Quaternion, Matrix4]) {
  type.prototype.clone = () => {
    throw Error('Unexpected clone during posing')
  }
}
for (const vest of ['burgundy', 'emerald'] as const)
  for (const garnish of ['cherry', 'olive'] as const)
    for (const cue of ['early', 'normal', 'late'] as const) {
      const recipe: Recipe = { v: 1, vest, garnish, cue }
      assert.deepEqual(decodeRecipe(encodeRecipe(recipe)), recipe)
      const beats = beatsFor(recipe)
      const shift = { early: -300, normal: 0, late: 300 }[cue]
      assert.equal(beats.tell, tell + shift)
      assert.equal(pass(beats.tell - 1, recipe).kind, 'mishap')
      assert.equal(pass(beats.tell, recipe).kind, 'serve')
      assert.deepEqual(
        takesFor(recipe).map((t) => t.durationMs),
        [5100 + shift, 4950 + shift],
      )
      rig.pose(0, Infinity, recipe)
      assert.equal(rig.garnish.name.toLowerCase(), garnish)
      assert.equal(props.getObjectByName('Cherry')!.visible, garnish === 'cherry')
      assert.equal(props.getObjectByName('Olive')!.visible, garnish === 'olive')
      assert.equal(jacket.material.color.getHex() === pigment, vest === 'emerald')
      assert.equal(jacket.material.map, grain)
      for (const { input, id } of takesFor(recipe)) {
        assert.equal(result(input, recipe), id)
        // Catch pose swaps and jumps between free flight, the head and the counter.
        for (const prop of [rig.tin, rig.lid, rig.garnish]) {
          for (const boundary of [
            (1650 * beats.tell) / tell,
            ...[launch, 645, landing, 1110, 1440, 1630].map((age) => age + Math.max(input, beats.tell)),
          ]) {
            rig.pose(boundary - 0.001, input, recipe)
            point.copy(prop.position)
            const before = new Quaternion().copy(prop.quaternion)
            rig.pose(boundary, input, recipe)
            assert(prop.position.distanceTo(point) < 1e-4)
            assert(before.angleTo(prop.quaternion) < 1e-4)
          }
        }
        const samples = Array.from({ length: 541 }, (_, i) => snapshot(i * 10, input, recipe))
        for (let i = 540; i >= 0; i--) assert.deepEqual(snapshot(i * 10, input, recipe), samples[i])
      }
    }
console.log('All 12 recipes. Mirrored contacts, cuffs and reverse seeks passed.')
