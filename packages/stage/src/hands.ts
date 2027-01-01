import { type Object3D, Vector3 } from 'three'

/** Wrist in the sleeve parent's coordinates. Swing and minimum elbow Z are in rig units. */
export type Arm = (wrist: Vector3, swing?: number, clearance?: number) => void
/** Defaults use orthographic stage units. Scale all lengths for metric rigs. */
export type SleeveOptions = {
  length?: number
  cuffHalf?: number
  overlap?: number
  depth?: number
  clearance?: number
}

/** Bind named poses and their root-local pivots once. Missing targets default to the pose origin. */
export function poses<K extends string>(
  parent: Object3D,
  names: readonly K[],
): (name: K) => { name: K; pose: Object3D; socket: Vector3; target: Vector3 } {
  function pivot(node: Object3D) {
    const point = new Vector3()
    for (let part: Object3D | null = node; part && part !== parent; part = part.parent) {
      localPoint(part, point, point)
    }
    return point
  }
  const parts = names.map((name) => {
    const pose = parent.getObjectByName(name)
    if (!pose) throw new Error('Missing pose ' + name)
    const socket = pose.getObjectByName(name + 'Socket')
    if (!socket) throw new Error('Missing ' + name + 'Socket')
    return { name, pose, socket: pivot(socket), target: pivot(pose.getObjectByName(name + 'Target') ?? pose) }
  })
  return (name) => {
    let active
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      part.pose.visible = part.name === name
      if (part.pose.visible) active = part
    }
    if (!active) throw new Error('Unknown pose ' + name)
    return active
  }
}

/** Map a local point to parent space. Supply out during animation. */
export function localPoint(root: Object3D, point: Vector3, out = new Vector3()): Vector3 {
  return out.copy(point).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position)
}

const up = new Vector3(0, 1, 0)

/** Fit centered unit-height +Y segments. The cuff's +Y tip touches the wrist. */
export function sleeve(
  shoulder: Vector3,
  upper: Object3D,
  elbow: Object3D,
  lower: Object3D,
  cuff: Object3D,
  options: SleeveOptions = {},
): Arm {
  const { length = 88, cuffHalf = 6, overlap = 5, depth = 0.46, clearance = 18 } = options
  const side = Math.sign(shoulder.x)
  const ray = new Vector3(),
    pole = new Vector3(),
    end = new Vector3()
  function segment(mesh: Object3D, from: Vector3, to: Vector3) {
    mesh.position.lerpVectors(from, to, 0.5)
    mesh.scale.y = ray.subVectors(to, from).length() + overlap
    mesh.quaternion.setFromUnitVectors(up, ray.normalize())
  }
  return (wrist, swing = 0, minZ = clearance) => {
    // Shorten the depth axis for the bend calculation only.
    ray.subVectors(wrist, shoulder)
    ray.z *= depth
    const reach = Math.min(length * (87 / 88), ray.length() * 0.45)
    const bend = Math.sqrt(length * length - reach * reach)
    ray.normalize()
    pole.set(0.74 * side, -1, -0.16)
    pole.addScaledVector(ray, -pole.dot(ray)).normalize()
    elbow.position.lerpVectors(shoulder, wrist, 0.47)
    elbow.position.x += pole.x * bend * 0.82 + side * swing
    elbow.position.y += pole.y * bend
    elbow.position.z = Math.max(minZ, wrist.z * 0.63 + pole.z * bend * 0.23)
    segment(upper, shoulder, elbow.position)
    ray.subVectors(wrist, elbow.position)
    const span = ray.length()
    if (span === 0) ray.copy(up)
    else ray.divideScalar(span)
    cuff.quaternion.setFromUnitVectors(up, ray)
    cuff.position.copy(wrist).addScaledVector(ray, -cuffHalf)
    // Keep the forearm behind the cuff even on a tightly folded arm.
    end.copy(wrist).addScaledVector(ray, -Math.min(span, 2 * cuffHalf + overlap / 2))
    segment(lower, elbow.position, end)
  }
}

/** Seat the mirrored target at contact in parent space, then solve the sleeve from the socket. */
export function glove<K extends string>(
  root: Object3D,
  names: readonly K[],
  side: -1 | 1,
  arm: Arm,
): (name: K, contact: Vector3, roll?: number, pitch?: number, yaw?: number, scale?: number) => void {
  const select = poses(root, names)
  const offset = new Vector3(),
    wrist = new Vector3()
  return (name, contact, roll = 0, pitch = 0, yaw = 0, scale = 1) => {
    const { socket, target } = select(name)
    root.visible = true
    root.scale.set(-side * scale, scale, scale)
    root.rotation.set(pitch, yaw, roll, 'ZXY')
    offset.copy(target).multiply(root.scale).applyQuaternion(root.quaternion)
    root.position.copy(contact).sub(offset)
    arm(localPoint(root, socket, wrist))
  }
}
