import { strict as assert } from 'node:assert'
import { Group, Quaternion, Vector3 } from 'three'
import { decodeRecipe, defaultRecipe, encodeRecipe, type Recipe } from '../src/recipe'
import { alignSockets, bindRig, socket } from '../src/rig'
import { beats, pass, sample } from '../src/script'
import { performanceFor } from '../src/story'

const scene = new Group()
const model = new Group()
scene.add(model)
model.position.set(0.25, 0.1, -1)
model.rotation.y = 0.4
const mesh = new Group()
mesh.name = 'sleeve'
mesh.position.set(0.5, 1, 0)
model.add(mesh)
const original = mesh.getWorldPosition(new Vector3())

const rig = bindRig(model, {
  Shoulder: { at: [0, 1, 0], parts: [] },
  Elbow: { parent: 'Shoulder', at: [0.25, 0, 0], parts: ['sleeve'] },
})
assert(mesh.getWorldPosition(new Vector3()).distanceTo(original) < 1e-8)
rig.joint('Shoulder').rotation.z = Math.PI / 2
const lifted = model.localToWorld(new Vector3(0, 1.5, 0))
assert(mesh.getWorldPosition(new Vector3()).distanceTo(lifted) < 1e-8)

const propParent = new Group()
const prop = new Group()
scene.add(propParent)
propParent.add(prop)
propParent.position.y = 2
propParent.rotation.x = 0.5
const contact = socket(prop, [0.15, 0.1, 0], [0, Math.PI, 0])
const grip = socket(rig.joint('Elbow'), [0.1, 0, 0])
alignSockets(prop, contact, grip)
assert(contact.getWorldPosition(new Vector3()).distanceTo(grip.getWorldPosition(new Vector3())) < 1e-8)
assert(
  1 - Math.abs(contact.getWorldQuaternion(new Quaternion()).dot(grip.getWorldQuaternion(new Quaternion()))) <
    1e-8,
)

assert.deepEqual(decodeRecipe(''), defaultRecipe)
for (const bad of [
  '#',
  'v1.indigo.late',
  '#v2.indigo.late',
  '#v1.indigo',
  '#v1.green.early',
  '#v1.indigo.fast',
  '#v1.indigo.late.',
  '#v1.indigo.late.extra',
  '#v1.indigo.late\n',
  '#v1.indigo.late%00',
  '#v1.indigo.\0late',
  '#v1.indigo.' + 'a'.repeat(49),
]) {
  assert.equal(decodeRecipe(bad), null, bad)
}

for (const tie of ['vermilion', 'indigo'] as const) {
  for (const [cue, ready] of [
    ['early', 1400],
    ['normal', 1650],
    ['late', 1900],
  ] as const) {
    const recipe: Recipe = { v: 1, tie, cue }
    assert.equal(encodeRecipe(recipe), `#v1.${tie}.${cue}`)
    assert.deepEqual(decodeRecipe(encodeRecipe(recipe)), recipe)
    const idle = (ms: number) => sample(ms, null, recipe)
    assert.equal(idle(0).tie, tie)
    assert.equal(idle(0).wet, false)
    assert.equal(idle(ready - 550).gaze, 0)
    assert(idle(ready - 549).gaze > 0)
    assert.equal(idle(ready - 270).shoulder, 0)
    assert(idle(ready - 269).shoulder > 0)
    assert.equal(idle(ready).shoulder, 1)
    assert.equal(pass(ready - 1, recipe).kind, 'spill')
    for (const at of [ready, ready + 1, 60000]) assert.equal(pass(at, recipe).kind, 'handoff')
    assert.equal(pass(1750, recipe).kind, cue === 'late' ? 'spill' : 'handoff')

    const { takes, storyBeats, at } = performanceFor(recipe)
    assert.deepEqual(takes, [
      { id: 'handoff', durationMs: ready + 1250, inputAt: ready + 100 },
      { id: 'spill', durationMs: 1550, inputAt: 240 },
    ])
    assert.equal(storyBeats.tell.timeMs, ready - 370)
    assert.equal(storyBeats.handoff.timeMs, ready + 800)
    assert.equal(storyBeats.spill.timeMs, 940)
    for (const { id, inputAt } of takes) {
      const take = pass(inputAt, recipe)
      assert.equal(take.kind, id)
      assert.deepEqual(at(id, inputAt - 1), idle(inputAt - 1))
      for (const reaction of [0, 140, 379, 380, 619, 620, 700]) {
        const time = inputAt + reaction
        const pose = sample(time, take, recipe)
        assert.deepEqual(at(id, time), pose)
        assert.equal(pose.wet, id === 'spill' && reaction >= 380)
        assert.equal(pose.finished, reaction >= 620)
        assert.equal(pose.tie, tie)
      }
    }
  }
}

const early = pass(beats.handoff - 1)
assert.equal(sample(early.at + beats.spill, early).wet, true)
assert.equal(sample(0, null).wet, false)
assert.equal(sample(early.at + 140, early).blink, true)
assert.equal(sample(early.at + 220, early).blink, false)
assert.equal(sample(beats.handoff + 300, pass(beats.handoff)).grip, 1)
assert.throws(() => bindRig(model, { Missing: { at: [0, 0, 0], parts: ['unlisted'] } }), /unlisted/)
assert.throws(() => bindRig(model, { Cycle: { at: [0, 0, 0], parent: 'Cycle', parts: [] } }), /cycle/)
console.log('Rest pose, pivot, grip, spill and reset passed.')
