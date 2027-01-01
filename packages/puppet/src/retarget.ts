import { type Object3D, Quaternion } from 'three'
import type { Skeleton } from './skeleton.js'

function pivots(model: Object3D | Skeleton) {
  if ('joints' in model) return new Map(model.joints.map(({ name, node }) => [name, node]))

  const names = new Map<string, Object3D | null>()
  model.traverse((node) => {
    if (node === model || !node.name) return
    names.set(node.name, names.has(node.name) ? null : node)
  })
  return names
}

// Change the local rotation basis using the two rest poses, excluding stage placement.
function basis(node: Object3D, rig: Object3D | Skeleton) {
  const root = 'joints' in rig ? rig.model : rig
  const rotation = node.quaternion.clone()
  for (let parent = node.parent; parent && parent !== root; parent = parent.parent)
    rotation.premultiply(parent.quaternion)
  return rotation
}

/** Copy bind-relative rotations between named pivots. The host samples the source first. */
export function retarget(source: Skeleton, target: Skeleton): ReturnType<typeof transfer>
export function retarget(
  source: Object3D | Skeleton,
  target: Object3D | Skeleton,
  mapping: Readonly<Record<string, string>>,
): ReturnType<typeof transfer>
export function retarget(
  source: Object3D | Skeleton,
  target: Object3D | Skeleton,
  mapping?: Readonly<Record<string, string>>,
) {
  const pairs = mapping
    ? Object.entries(mapping)
    : 'joints' in source && 'joints' in target
      ? source.joints.map(({ name }) => [name, name] as const)
      : []
  return transfer(source, target, pairs)
}

function transfer(
  source: Object3D | Skeleton,
  target: Object3D | Skeleton,
  mapping: readonly (readonly [string, string])[],
) {
  const inputs = pivots(source)
  const outputs = pivots(target)
  const names = new Set<string>()
  const pairs = mapping.map(([from, to]) => {
    const driver = inputs.get(from)
    const receiver = outputs.get(to)
    if (!driver || !receiver) throw Error('Missing or ambiguous joint: ' + from + ' → ' + to)
    if (driver === receiver || names.has(to)) throw Error('Joint driven more than once: ' + to)
    names.add(to)
    const axes = basis(receiver, target).invert().multiply(basis(driver, source))
    return {
      driver,
      receiver,
      rest: receiver.quaternion.clone(),
      inverse: driver.quaternion.clone().invert(),
      axes,
      back: axes.clone().invert(),
    }
  })
  if (!pairs.length) throw Error('Expected a joint mapping')
  const driven = new Set(pairs.map((pair) => pair.receiver))
  if (pairs.some((pair) => driven.has(pair.driver)))
    throw Error('A target joint cannot also drive this transfer')
  const delta = new Quaternion()
  return {
    apply() {
      for (const { driver, receiver, rest, inverse, axes, back } of pairs) {
        delta.copy(inverse).multiply(driver.quaternion)
        receiver.quaternion.copy(rest).multiply(axes).multiply(delta).multiply(back)
      }
    },
    reset() {
      for (const { receiver, rest } of pairs) receiver.quaternion.copy(rest)
    },
  }
}
