import * as T from 'three'

export type Sheep = { model: T.Object3D; home: T.Vector3; normal: T.Vector3; facing: T.Quaternion }

const { smoothstep, clamp } = T.MathUtils

export function walkHome(
  animal: Sheep,
  landing: T.Vector3,
  centre: T.Vector3,
  radius: number,
  landed: number,
  released: number,
) {
  const { model, normal, home, facing } = animal
  const angle = landing.angleTo(normal)
  const distance = radius * angle
  const duration = Math.min(3400, (distance * 1000) / 1.2)
  const start = landed + 500
  const arrival = start + duration
  const end = arrival + 600
  const axis = new T.Vector3().crossVectors(landing, normal)
  if (axis.lengthSq() < 1e-16) axis.set(1, 0, 0).applyQuaternion(facing)
  axis.normalize()
  // Build the travel frame at home, then carry it backwards along the great circle.
  const forward = new T.Vector3().crossVectors(axis, normal)
  const travel = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(axis, normal, forward))
  const rotation = new T.Quaternion()
  const position = centre.clone().addScaledVector(landing, radius)
  const sideways = new T.Vector3()
  let strength = 0
  let cancelled: number | undefined
  const gait = { jump: 1, squat: 0, sleep: 1, step: 0 }

  const strides = distance / (1.35 * model.scale.y)

  // Sample the route without changing the model.
  function sample(time: number, target: T.Vector3) {
    const fraction = duration ? clamp((time - start) / duration, 0, 1) : 1
    rotation.setFromAxisAngle(axis, angle * (fraction - 1))
    target.copy(normal).applyQuaternion(rotation).multiplyScalar(radius).add(centre)
    return fraction
  }

  function advance(time: number) {
    if (cancelled !== undefined) return time < cancelled + 320
    if (time >= end) {
      model.position.copy(home)
      model.quaternion.copy(facing)
      return false
    }
    strength =
      smoothstep(time, Math.max(released, landed - 320), landed) *
      (1 - smoothstep(time, arrival, arrival + 360))
    if (time < landed) return true
    const fraction = sample(time, position)
    model.position.copy(position)
    const turn = clamp((time - landed - 140) / 360, 0, 1) - clamp((time - arrival) / 360, 0, 1)
    model.quaternion.copy(facing).slerp(travel, turn).premultiply(rotation)
    gait.jump = 1 - smoothstep(time, landed, landed + 100)
    gait.squat = Math.sin(Math.PI * clamp((time - landed) / 160, 0, 1))
    gait.sleep = 1 - smoothstep(time, landed, start) + smoothstep(time, arrival + 100, end)
    // Finish on a planted half-stride. Short trips need only a fraction of a swing.
    gait.step = Math.sin(Math.PI * Math.max(1, Math.round(strides)) * fraction) * Math.min(1, strides)
    return true
  }

  function sidestep(other: Sheep, offset: T.Vector3, time: number) {
    if (other === animal) return
    const separation = position.distanceTo(other.home)
    if (separation >= 1.15) return
    // Signed distance to the fixed plane of the route. Break ties to the left.
    const cross = radius * other.normal.dot(axis)
    const gap = 0.62 - Math.abs(cross)
    if (gap <= 0) return
    const fade = cancelled === undefined ? 1 : 1 - smoothstep(time, cancelled, cancelled + 320)
    const amount = strength * fade * gap * (1 - smoothstep(separation, 0, 1.15))
    sideways.copy(axis).projectOnPlane(other.normal).normalize()
    offset.addScaledVector(sideways, cross > 1e-8 ? amount : -amount)
  }

  function cancel(time: number) {
    cancelled = time
  }
  return { animal, advance, gait, sidestep, cancel }
}

export type Walk = ReturnType<typeof walkHome>
