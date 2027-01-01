import { expect, test } from 'bun:test'
import { Bone, Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {
  biped,
  buildSkeleton,
  courierSkeleton,
  limb,
  type SkeletonModule,
  skeleton,
} from '../packages/puppet/src/skeleton'

test('the exported courier exposes only body links and keeps grip and gaze attached to their drivers', async () => {
  const { exportMesh } = await import(Bun.resolveSync('sculta-3d', import.meta.dir + '/../packages/puppet'))
  const source = await Bun.file(new URL('../examples/studio/art/courier.sculta', import.meta.url)).text()
  const bytes = await exportMesh(source, 'glb', { scene: true, strict: true })
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '')
  const rig = courierSkeleton(scene)
  const built = biped()
  for (const { name, node } of [...rig.joints, ...rig.controls, ...rig.sockets]) {
    const actual = built.model.getObjectByName(name)!.getWorldPosition(new Vector3())
    expect(actual.distanceTo(node.getWorldPosition(new Vector3()))).toBeLessThan(1e-6)
  }
  const tall = biped({ legScale: 1.25 })
  expect(tall.socket('soleR').getWorldPosition(new Vector3()).y).toBeCloseTo(0)
  expect(tall.joint('head').position.y).toBeCloseTo(built.joint('head').position.y)
  const [, elbow, hand] = rig.chain('armL')
  const grip = rig.socket('gripL')
  expect(grip.parent).toBe(hand)
  expect(rig.control('pupilR').parent).toBe(rig.joint('head'))
  expect(rig.links.some(({ to }) => to === grip)).toBe(false)
  const rest = grip.getWorldPosition(new Vector3())
  elbow.rotation.z = Math.PI / 2
  expect(grip.getWorldPosition(new Vector3()).distanceTo(rest)).toBeGreaterThan(0.2)
  expect(() => rig.joint('capMount')).toThrow('Unknown joint')
})

const trunk: SkeletonModule = {
  joints: [{ name: 'base' }],
  sockets: [{ name: 'tool', joint: 'tip', at: [1, 0, 0] }],
}
const crane = limb(
  'boom',
  'base',
  ['pivot', 'hinge', 'tip'],
  [
    [0, 2, 0],
    [1, 0, 0],
    [2, 0, 0],
  ],
)

test('reusing the same modules in another order creates independent poseable bones and attachments', () => {
  const first = buildSkeleton(crane, trunk)
  const second = buildSkeleton(trunk, crane)
  const [pivot] = first.chain('boom')
  expect(pivot).toBeInstanceOf(Bone)
  pivot.rotation.z = Math.PI / 2
  expect(first.socket('tool').getWorldPosition(new Vector3()).y).toBeCloseTo(6)
  expect(second.socket('tool').getWorldPosition(new Vector3()).y).toBeCloseTo(2)
  const duplicate = new Group()
  duplicate.name = 'tip'
  first.model.add(duplicate)
  expect(() => skeleton(first.model, trunk, crane)).toThrow('tip')
  expect(first.socket('tool').parent).toBe(first.joint('tip'))
})

test('invalid modules cannot create cyclic hierarchies or pass collapsed links to IK', () => {
  expect(() =>
    buildSkeleton({ joints: [{ name: 'base' }, { name: 'a', parent: 'b' }, { name: 'b', parent: 'a' }] }),
  ).toThrow('cycle')
  expect(() => buildSkeleton(trunk, limb('boom', 'base', ['pivot', 'hinge', 'tip']))).toThrow('Zero-length')
})
