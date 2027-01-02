import { expect, test } from 'bun:test'
import { Group, Vector3 } from 'three'
import { chainIK, limbIK, springChain, twoBoneIK } from '../packages/puppet/src/ik.js'
import { buildSkeleton, limb as limbModule } from '../packages/puppet/src/skeleton.js'

const world = (node: Group) => node.getWorldPosition(new Vector3())
function limb() {
  const joints = Array.from({ length: 5 }, () => new Group())
  joints.slice(1).forEach((child, i) => {
    child.position.y = -1
    joints[i].add(child)
  })
  return joints
}

test('a moved and scaled puppet reaches a world point without accumulating the blend on replay', () => {
  const [root, mid, tip] = limb()
  const actor = new Group()
  actor.add(root)
  mid.rotation.z = 0.2
  const ik = twoBoneIK(root, mid, tip)
  actor.position.set(3, 2, -1)
  actor.rotation.y = 0.9
  actor.scale.setScalar(2)
  const target = new Vector3(3, 0, -1)
  const hint = new Vector3(4, 2, -1)
  expect(ik.solve(target, hint).reachable).toBe(true)
  expect(world(mid).x).toBeGreaterThan(3)
  expect(world(tip).distanceTo(target)).toBeLessThan(1e-6)
  ik.solve(target, hint, 0.4)
  const partial = world(tip)
  const far = ik.solve(new Vector3(3, -4, -1), hint)
  expect(far.reachable).toBe(false)
  expect(far.error).toBeCloseTo(2)
  ik.solve(target, hint, 0.4)
  expect(world(tip).distanceTo(partial)).toBeLessThan(1e-6)
  ik.solve(target, hint, 0)
  expect(mid.rotation.z).toBeCloseTo(0.2)
})

test('rescaling a forearm after binding keeps reachable targets in range', () => {
  const [root, mid, tip] = limb()
  const ik = twoBoneIK(root, mid, tip)
  mid.scale.setScalar(2)
  const target = new Vector3(0, -2, 0)
  expect(ik.solve(target, new Vector3(1, 0, 0)).reachable).toBe(true)
  expect(world(tip).distanceTo(target)).toBeLessThan(1e-6)
})

test('a constrained elbow stops short even when the arm could straighten', () => {
  const rig = buildSkeleton(
    { joints: [{ name: 'body' }] },
    limbModule(
      'arm',
      'body',
      ['shoulder', 'elbow', 'hand'],
      [
        [0, 0, 0],
        [0, -1, 0],
        [0, -1, 0],
      ],
      [0, 90],
    ),
  )
  const ik = limbIK(rig, 'arm')
  expect(ik.solve(new Vector3(0, -2, 0), new Vector3(0, -1, 0)).error).toBeCloseTo(2 - Math.SQRT2)
  const shoulder = rig.joint('shoulder')
  const posed = shoulder.quaternion.clone()
  expect(() => ik.solve(new Vector3(NaN, 0, 0), new Vector3())).toThrow()
  rig.model.scale.y = 2
  expect(() => ik.solve(new Vector3(), new Vector3())).toThrow()
  expect(shoulder.quaternion.equals(posed)).toBe(true)
})

test('a hanging tail can fold on axis and recover its curved FK pose after an unreachable drag', () => {
  const joints = limb()
  const tail = chainIK(joints)
  expect(tail.solve(new Vector3(0, -3, 0)).reachable).toBe(true)
  tail.reset()
  joints[1].rotation.z = 0.45
  joints[2].rotation.x = -0.3
  tail.captureFK()
  const rest = world(joints[4])
  expect(tail.solve(new Vector3(1, -3, 1)).reachable).toBe(true)
  expect(tail.solve(new Vector3(0, -3.999, 0)).reachable).toBe(true)
  expect(tail.solve(new Vector3(6, 0, 0)).error).toBeCloseTo(2)
  tail.reset()
  expect(world(joints[4]).distanceTo(rest)).toBeLessThan(1e-6)
})

test('a folded chain can reach along its axis even when the tip starts at the root', () => {
  for (const hinge of [1, 2]) {
    const joints = limb()
    joints[hinge].quaternion.set(0, 0, 1, 0)
    const target = new Vector3(0, -0.5, 0)
    expect(chainIK(joints).solve(target).reachable).toBe(true)
    expect(world(joints[4]).distanceTo(target)).toBeLessThan(1e-5)
  }
})

test('spring tips lag a moving root, settle without stretch and reset on teleport', () => {
  const joints = limb()
  const spring = springChain(joints)
  joints[0].position.x = 1
  spring.update(1 / 60)
  expect(world(joints[4]).x).toBeLessThan(0.5)
  for (let i = 1; i < joints.length; i++)
    expect(world(joints[i]).distanceTo(world(joints[i - 1]))).toBeCloseTo(1)
  for (let i = 0; i < 180; i++) spring.update(1 / 60)
  expect(world(joints[4]).x).toBeCloseTo(1)
  joints[0].position.x = 5
  spring.reset()
  spring.update(1 / 60)
  expect(world(joints[4]).x).toBeCloseTo(5)
})

test('a reparented chain uses the new host transform and keeps previous blended results intact', () => {
  const joints = limb()
  const root = joints[0]
  const tip = joints[4]
  const first = new Group()
  first.add(root)
  const chain = chainIK(joints)
  const target = new Vector3(1, -3, 0)
  const partial = chain.solve(target, 0.5)
  expect(partial.reachable).toBe(true)
  expect(partial.error).toBeGreaterThan(0)
  expect(partial.error).toBeCloseTo(world(tip).distanceTo(target), 10)
  const saved = { ...partial }

  const next = new Group()
  next.position.set(9, 3, 4)
  next.rotation.y = 0.7
  next.scale.setScalar(1.5)
  next.add(root)
  target.set(10, -2, 4)
  const result = chain.solve(target)
  expect(result.reachable).toBe(true)
  expect(result.distance).toBeCloseTo(next.position.distanceTo(target), 10)
  expect(world(tip).distanceTo(target)).toBeLessThan(1e-5)
  expect(partial).toEqual(saved)
})
