import { MathUtils, type Object3D, Quaternion, Vector3 } from 'three'
import type { Skeleton } from './skeleton.js'
import { type Bounds, twoBone } from './two-bone.js'

function validatePose(joints: readonly Object3D[]) {
  for (let node: Object3D | null = joints[joints.length - 2]; node; node = node.parent) {
    const { x, y, z } = node.scale
    if (!(x > 0 && Number.isFinite(x) && x === y && y === z))
      throw Error('Expected positive uniform joint and parent scales')
    if (!Number.isFinite(node.position.lengthSq() + node.quaternion.lengthSq()))
      throw Error('Invalid joint pose')
  }
}

// Direct rigid links with positive uniform scales. Only local rotations are driven.
function chain(joints: readonly Object3D[]) {
  if (joints.length < 2) throw Error('Expected at least two joints')
  validatePose(joints)
  const links = joints.slice(0, -1)
  const axes = links.map((joint, i) => {
    const next = joints[i + 1]
    if (next.parent !== joint || !next.position.length() || !Number.isFinite(next.position.lengthSq()))
      throw Error('Expected direct nonzero links')
    return next.position.clone().normalize()
  })
  const fk = links.map((joint) => joint.quaternion.clone())
  const tip = joints[joints.length - 1]
  const points = joints.map(() => new Vector3())
  const position = new Vector3()
  const scale = new Vector3()
  const rotation = new Quaternion()
  const direction = new Vector3()
  readPose()

  function readPose() {
    // One walk from the tip refreshes every link and the host's current parents.
    tip.updateWorldMatrix(true, false)
    for (let i = 0; i < joints.length; i++) points[i].setFromMatrixPosition(joints[i].matrixWorld)
  }
  function reset() {
    links.forEach((joint, i) => joint.quaternion.copy(fk[i]))
  }
  function captureFK() {
    validatePose(joints)
    links.forEach((joint, i) => fk[i].copy(joint.quaternion))
  }
  function sample(target?: Vector3, weight = 1, hint?: Vector3) {
    if (
      !Number.isFinite(weight) ||
      (target && !Number.isFinite(target.lengthSq())) ||
      (hint && !Number.isFinite(hint.lengthSq()))
    )
      throw Error('Invalid IK input')
    validatePose(joints)
    reset()
    readPose()
  }
  function aim(i: number, world: Vector3) {
    const joint = links[i]
    joint.matrixWorld.decompose(position, rotation, scale)
    rotation.invert()
    direction.copy(world).normalize().applyQuaternion(rotation)
    joint.quaternion.multiply(rotation.setFromUnitVectors(axes[i], direction))
    // Solvers aim from root to tip. Only this joint and the next need refreshing.
    joint.updateWorldMatrix(false, false, true)
    joints[i + 1].updateWorldMatrix(false, false, true)
  }
  function finish(target: Vector3, weight: number, tolerance = 1e-6) {
    const distance = points[0].distanceTo(target)
    let error = direction.setFromMatrixPosition(tip.matrixWorld).distanceTo(target)
    const reachable = error <= tolerance
    const t = MathUtils.clamp(weight, 0, 1)
    if (t < 1) {
      links.forEach((joint, i) =>
        joint.quaternion.slerpQuaternions(fk[i], rotation.copy(joint.quaternion), t),
      )
      error = tip.getWorldPosition(direction).distanceTo(target)
    }
    return { distance, reachable, error }
  }
  return { reset, captureFK, points, sample, aim, finish }
}

/** World-space target and bend hint points. Distance bounds use unscaled link units. */
export function twoBoneIK(root: Object3D, mid: Object3D, tip: Object3D, bounds?: Bounds) {
  const { reset, captureFK, points, sample, aim, finish } = chain([root, mid, tip])
  const first = mid.position.length()
  let scale = mid.scale.x
  let solver = twoBone(first, tip.position.length() * scale, bounds)
  const pole = new Vector3()
  function solve(target: Vector3, hint: Vector3, weight = 1) {
    sample(target, weight, hint)
    if (mid.scale.x !== scale) {
      solver = twoBone(first, tip.position.length() * mid.scale.x, bounds)
      scale = mid.scale.x
    }
    const origin = points[0]
    solver.solve(origin, target, pole.subVectors(hint, origin), origin.distanceTo(points[1]) / first)
    aim(0, solver.upper)
    aim(1, solver.lower)
    return finish(target, weight)
  }
  return { reset, captureFK, solve }
}

/** Apply a named limb's interior angle limits to a world-space reach. */
export function limbIK(rig: Skeleton, name: string) {
  const angles = rig.chains.find((item) => item.name === name)?.angles
  return twoBoneIK(...rig.chain(name), angles && { angles })
}

/** FABRIK from the captured FK pose. Tolerance is in world units. */
export function chainIK(joints: readonly Object3D[], { iterations = 64, tolerance = 1e-5 } = {}) {
  if (!(Number.isInteger(iterations) && iterations > 0 && tolerance > 0 && Number.isFinite(tolerance)))
    throw Error('Invalid solver settings')
  const { reset, captureFK, points, sample, aim, finish } = chain(joints)
  const last = points.length - 1
  const lengths = new Float64Array(last)
  const pose = points.map((p) => p.clone())
  const delta = new Vector3()
  const ray = new Vector3()

  function place(i: number, anchor: number) {
    delta.subVectors(pose[i], pose[anchor])
    if (!delta.lengthSq()) delta.subVectors(points[i], points[anchor])
    pose[i].copy(pose[anchor]).addScaledVector(delta.normalize(), lengths[Math.min(i, anchor)])
  }
  function solve(target: Vector3, weight = 1) {
    sample(target, weight)
    let reach = 0
    for (let i = 0; i < last; i++) {
      lengths[i] = points[i].distanceTo(points[i + 1])
      reach += lengths[i]
      pose[i].copy(points[i])
    }
    const distance = ray.subVectors(target, points[0]).length()
    ray.normalize()
    if (distance >= reach) {
      for (let i = 0; i < last; i++) aim(i, ray)
    } else {
      // Collinear links need a bend seed. The first link defines the axis
      // even when the chain folds back onto the root.
      const axis = delta.subVectors(points[1], points[0]).normalize()
      const offset = pose[last]
      const onAxis = (point: Vector3) => offset.subVectors(point, points[0]).cross(axis).lengthSq() < 1e-16
      if (points[last].distanceTo(target) > tolerance && onAxis(target) && points.every(onAxis)) {
        if (Math.abs(axis.x) < 0.9) offset.set(1, 0, 0)
        else offset.set(0, 0, 1)
        for (let i = 1; i < last; i++)
          pose[i].addScaledVector(offset, reach * 0.1 * Math.sin((Math.PI * i) / last))
      }
      for (let pass = 0; pass < iterations; pass++) {
        pose[last].copy(target)
        for (let i = last - 1; i >= 0; i--) place(i, i + 1)
        pose[0].copy(points[0])
        for (let i = 1; i <= last; i++) place(i, i - 1)
        if (pose[last].distanceTo(target) <= tolerance) break
        // Near extension, shortening is quadratic in the bend. Rescale the
        // lateral offsets together to avoid stalling with a kink at the tip.
        const slack = reach - delta.subVectors(pose[last], points[0]).dot(ray)
        if (pass + 1 < iterations && distance > reach * 0.9 && slack > 0) {
          const scale = Math.sqrt((reach - distance) / slack)
          for (let i = 1; i < last; i++) {
            delta.subVectors(pose[i], points[0])
            delta.addScaledVector(ray, -delta.dot(ray))
            pose[i].addScaledVector(delta, scale - 1)
          }
        }
      }
      for (let i = 0; i < last; i++) aim(i, delta.subVectors(pose[i + 1], pose[i]))
    }
    return finish(target, weight, tolerance)
  }
  return { reset, captureFK, solve }
}

/** Damped world-space follow-through. Reset after teleports or before replay. */
export function springChain(joints: readonly Object3D[], { stiffness = 100, damping = 16 } = {}) {
  if (!(stiffness > 0 && damping >= 0 && Number.isFinite(stiffness + damping))) throw Error('Invalid spring')
  const rig = chain(joints)
  const positions = rig.points.map((point) => point.clone())
  const velocities = positions.map(() => new Vector3())
  const delta = new Vector3()
  function reset() {
    rig.sample()
    positions.forEach((p, i) => {
      p.copy(rig.points[i])
      velocities[i].setScalar(0)
    })
  }
  function update(deltaSeconds: number) {
    if (!(Number.isFinite(deltaSeconds) && deltaSeconds >= 0)) throw Error('Invalid delta time')
    if (!deltaSeconds) return
    rig.sample()
    positions[0].copy(rig.points[0])
    for (let i = 1; i < positions.length; i++) {
      const p = positions[i]
      const parent = positions[i - 1]
      const velocity = velocities[i]
      const length = rig.points[i].distanceTo(rig.points[i - 1])
      // Implicit Euler remains stable across long frames.
      velocity
        .addScaledVector(delta.subVectors(rig.points[i], p), stiffness * deltaSeconds)
        .divideScalar(1 + deltaSeconds * (damping + stiffness * deltaSeconds))
      p.addScaledVector(velocity, deltaSeconds)
      delta.subVectors(p, parent)
      if (!delta.lengthSq()) delta.subVectors(rig.points[i], rig.points[i - 1])
      delta.normalize()
      velocity.addScaledVector(delta, -velocity.dot(delta))
      p.copy(parent).addScaledVector(delta, length)
      rig.aim(i - 1, delta)
    }
  }
  return { reset, captureFK: rig.captureFK, update }
}
