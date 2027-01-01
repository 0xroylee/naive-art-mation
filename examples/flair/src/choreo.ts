import { Matrix4, type Object3D, Quaternion, Vector3 } from 'three'

function clamp(t: number) {
  return Math.max(0, Math.min(1, t))
}

/** Unit parabola, zero outside [0, 1]. */
export function arc(t: number): number {
  t = clamp(t)
  return 4 * t * (1 - t)
}

/** Damped impulse in milliseconds, frequency in radians per millisecond. */
export function recoil(ageMs: number, frequency = 0.024, decayMs = 172): number {
  return ageMs <= 0 ? 0 : Math.sin(ageMs * frequency) * Math.exp(-ageMs / decayMs)
}

/** Smoothstep rows of [time, ...channels] in increasing time order. Supply out during animation. */
export function sampleKeys(
  time: number,
  frames: readonly (readonly number[])[],
  out: number[] = [],
): number[] {
  if (!frames.length) throw new Error('Expected at least one keyframe')
  let i = 0
  while (i + 1 < frames.length && time >= frames[i + 1][0]) i++
  const a = frames[i],
    b = frames[i + 1] ?? a
  // Halve opposite finite timestamps before subtraction if their span overflows.
  const scale = Number.isFinite(b[0] - a[0]) ? 1 : 0.5
  const start = a[0] * scale
  const t = a === b ? 0 : clamp((time * scale - start) / (b[0] * scale - start))
  const weight = t * t * (3 - 2 * t)
  out.length = a.length - 1
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * weight
  return out
}

/** Clamped flight with a +Y lift at midpoint. */
export function parabolicFlight(
  from: Vector3,
  to: Vector3,
  t: number,
  height: number,
  out: Vector3,
): Vector3 {
  out.lerpVectors(from, to, clamp(t))
  out.y += height * arc(t)
  return out
}

const up = new Vector3(0, 1, 0)
const direction = new Vector3()

/** Show the tail-to-head fraction of a centered unit +Y stream in parent space. Return visibility. */
export function aimStream(mesh: Object3D, from: Vector3, to: Vector3, head: number, tail: number): boolean {
  head = clamp(head)
  tail = clamp(tail)
  const span = direction.subVectors(to, from).length()
  mesh.position.lerpVectors(from, to, (head + tail) / 2)
  mesh.scale.y = Math.max(0, head - tail) * span
  mesh.quaternion.setFromUnitVectors(up, direction.normalize())
  mesh.visible = mesh.scale.y > 0
  return mesh.visible
}

const relative = new Matrix4()
const destination = new Vector3(),
  scale = new Vector3()
const rotation = new Quaternion()

/** Blend from stage (prop parent) space to socket-local pose without reparenting. */
export function handoffSpace(
  prop: Object3D,
  stagePos: Vector3,
  stageRot: Quaternion,
  socketParent: Object3D,
  localOffset: Vector3,
  localRot: Quaternion,
  attachWeight: number,
): void {
  socketParent.updateWorldMatrix(true, false)
  relative.copy(socketParent.matrixWorld)
  if (prop.parent) {
    prop.parent.updateWorldMatrix(true, false)
    relative.copy(prop.parent.matrixWorld).invert().multiply(socketParent.matrixWorld)
  }
  relative.decompose(destination, rotation, scale)
  destination.copy(localOffset).applyMatrix4(relative)
  rotation.multiply(localRot)
  const weight = clamp(attachWeight)
  prop.position.lerpVectors(stagePos, destination, weight)
  prop.quaternion.slerpQuaternions(stageRot, rotation, weight)
}
