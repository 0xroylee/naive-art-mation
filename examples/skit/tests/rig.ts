import { strict as assert } from 'node:assert'
import { Group, Quaternion, Vector3 } from 'three'
import { alignSockets, bindRig, socket } from '../src/rig'
import { beats, pass, sample } from '../src/script'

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

const early = pass(beats.handoff - 1)
assert.equal(sample(early.at + beats.spill, early).wet, true)
assert.equal(sample(0, null).wet, false)
assert.equal(sample(early.at + 140, early).blink, true)
assert.equal(sample(early.at + 220, early).blink, false)
assert.equal(sample(beats.handoff + 300, pass(beats.handoff)).grip, 1)
assert.throws(() => bindRig(model, { Missing: { at: [0, 0, 0], parts: ['unlisted'] } }), /unlisted/)
assert.throws(() => bindRig(model, { Cycle: { at: [0, 0, 0], parent: 'Cycle', parts: [] } }), /cycle/)
console.log('Rest pose, pivot, grip, spill and reset passed.')
