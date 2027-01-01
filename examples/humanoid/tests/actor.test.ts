import { expect, test } from 'bun:test'
import { Group, Object3D, Quaternion, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindActor, inspectorRig } from '../src/actor'
import { duration, perform } from '../src/performance'

const file = new URL('../public/models/inspector.glb', import.meta.url)
const loadModel = async () =>
  (await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), '')).scene

function skinned(model: Object3D, name: string) {
  const mesh = model.getObjectByName(name)
  if (!(mesh instanceof SkinnedMesh)) throw Error(`Missing skinned mesh ${name}`)
  return mesh
}

test('authored GLB turns about its local axes from the nonidentity bind pose', async () => {
  const model = await loadModel()
  const actor = bindActor(model, inspectorRig)
  const head = model.getObjectByName('cranium')!
  const rest = head.quaternion.clone()
  expect(rest.angleTo(new Quaternion())).toBeGreaterThan(0.06)
  actor.pose('head', 0.26, -0.13)
  const expected = rest
    .clone()
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.26))
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.13))
  expect(expected.angleTo(head.quaternion)).toBeLessThan(1e-7)

  const eye = model.getObjectByName('oculusL')!
  const eyeRest = eye.quaternion.clone()
  actor.gaze(0.2, -0.08)
  expect(eye.quaternion.angleTo(eyeRest)).toBeGreaterThan(0.2)
  const pupil = skinned(model, 'PupilL')
  const blink = pupil.morphTargetDictionary!.Blink
  actor.expression('blink', 0.8)
  expect(pupil.morphTargetInfluences![blink]).toBeCloseTo(0.8)
  actor.reset()
  expect(head.quaternion.angleTo(rest)).toBeLessThan(1e-7)
  expect(eye.quaternion.angleTo(eyeRest)).toBeLessThan(1e-7)
  expect(pupil.morphTargetInfluences![blink]).toBe(0)
})

test('weighted sleeve deforms and transformed prop contact follows the hand through the lift', async () => {
  const model = await loadModel()
  const scene = new Group()
  const propParent = new Group()
  const prop = new Group()
  const contact = new Object3D()
  propParent.position.set(0.12, -0.15, 0.21)
  propParent.rotation.set(0.2, 0.4, -0.16)
  propParent.scale.setScalar(1.2)
  model.position.set(-0.31, 0.14, 0.092)
  model.rotation.y = 0.15
  contact.position.set(0.028, 0.145, -0.014)
  contact.rotation.x = 0.13
  scene.add(model, propParent)
  propParent.add(prop)
  prop.add(contact)

  const sleeve = skinned(model, 'SleeveUpperL')
  const weights = sleeve.geometry.getAttribute('skinWeight')
  const vertex = Array.from({ length: weights.count }, (_, n) => n).find(
    (n) => weights.getY(n) > 0.3 && weights.getX(n) > 0.3,
  )
  expect(vertex).toBeDefined()
  const sample = (index: number) =>
    sleeve.applyBoneTransform(
      index,
      new Vector3().fromBufferAttribute(sleeve.geometry.attributes.position, index),
    )
  scene.updateMatrixWorld(true)
  const before = sample(vertex!)
  expect(
    before.distanceTo(new Vector3().fromBufferAttribute(sleeve.geometry.attributes.position, vertex!)),
  ).toBeLessThan(1e-6)

  const actor = bindActor(model, inspectorRig)
  for (const time of [0, 200, 600, 850, 1000, 1240, 1340, duration]) {
    perform(actor, time)
    actor.grip(prop, contact)
    expect(
      contact.getWorldPosition(new Vector3()).distanceTo(actor.socket.getWorldPosition(new Vector3())),
    ).toBeLessThan(1e-7)
    expect(
      contact.getWorldQuaternion(new Quaternion()).angleTo(actor.socket.getWorldQuaternion(new Quaternion())),
    ).toBeLessThan(1e-6)
  }
  scene.updateMatrixWorld(true)
  expect(sample(vertex!).distanceTo(before)).toBeGreaterThan(0.02)
})

test('rejects missing or ambiguous aliases, incomplete skin and missing morph targets', async () => {
  const model = await loadModel()
  const rig = structuredClone(inspectorRig)
  expect(() => bindActor(new Group(), rig)).toThrow('no skinned mesh')
  rig.joints.head.aliases.push('pelvis')
  expect(() => bindActor(model, rig)).toThrow('Expected one bone for head')
  rig.joints.head.aliases = ['missing']
  expect(() => bindActor(model, rig)).toThrow('found 0')
  rig.joints.head.aliases = ['cranium']
  rig.morphs.press = ['missing']
  expect(() => bindActor(model, rig)).toThrow('Missing morph press')
  const uniform = skinned(model, 'Uniform').geometry
  uniform.getAttribute('skinIndex').setX(0, 999)
  expect(() => bindActor(model, rig)).toThrow('Invalid skin influence on Uniform')
  uniform.deleteAttribute('skinWeight')
  expect(() => bindActor(model, rig)).toThrow('Incomplete skin on Uniform')
})
