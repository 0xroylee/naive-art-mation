import * as T from 'three'
import { walkHome, type Sheep } from './walk'

export type Point = { x: number; y: number }

export function liftSheep(
  animal: Sheep,
  at: Point,
  camera: T.PerspectiveCamera,
  centre: T.Vector3,
  radius: number,
  now: number,
) {
  const { model, home, normal, facing } = animal
  // Work in camera space so the grip and the three walls share the same projection.
  const origin = camera.worldToLocal(centre.clone())
  const depth = -camera.worldToLocal(home.clone()).z
  const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  const scale = model.scale.y
  const position = camera.worldToLocal(model.position.clone())
  position.multiplyScalar(-depth / position.z)
  const velocity = new T.Vector3()
  const radial = new T.Vector3()
  const trajectory: T.Vector3[] = []
  const interval = 1000 / 120
  const tilt = new T.Quaternion()
  const offset = position.clone().sub(pointer(at))
  let lastMove = now
  let released = 0

  function pointer({ x, y }: Point) {
    return new T.Vector3((2 * x - 1) * camera.aspect, 1 - 2 * y, 0).multiplyScalar(depth * slope)
  }

  function walls() {
    const half = -position.z * slope
    const side = half * camera.aspect - 3.25 * scale
    const top = half - 3 * scale
    if (Math.abs(position.x) > side) {
      position.x = Math.sign(position.x) * side
      if (velocity.x * position.x > 0) velocity.x *= -0.35
    }
    if (position.y > top) {
      position.y = top
      if (velocity.y > 0) velocity.y *= -0.25
    }
    position.y = Math.max(position.y, -half + 0.45 * scale)
  }

  function carry(target: T.Vector3) {
    position.copy(target)
    walls()
    const horizontal = position.x ** 2 + (position.z - origin.z) ** 2
    const floor = origin.y + Math.sqrt(Math.max(0, (radius + 0.12) ** 2 - horizontal))
    position.y = Math.max(position.y, floor)
  }
  carry(position)

  let last = pointer(at)
  function move(point: Point, time: number) {
    const next = pointer(point)
    const ms = Math.max(4, time - lastMove)
    const speed = next
      .clone()
      .sub(last)
      .multiplyScalar(1000 / Math.min(ms, 56))
    velocity.lerp(speed, 1 - Math.exp(-ms / 48))
    lastMove = time
    last = next
    carry(next.clone().add(offset))
  }

  function release(cancel: boolean, time: number) {
    velocity.multiplyScalar(cancel ? 0 : Math.exp(-(time - lastMove) / 70)).clampLength(0, 8)
    // Preview the throw so neighbours can clear the landing before touchdown.
    released = time
    trajectory.push(position.clone())
    do {
      radial.subVectors(origin, position).normalize()
      velocity.addScaledVector(radial, 14 / 120)
      position.addScaledVector(velocity, 1 / 120)
      walls()
      trajectory.push(position.clone())
    } while (position.distanceTo(origin) > radius && trajectory.length < 600)
    // End the final interpolation on the surface, even when the last step overshoots.
    const lastPoint = trajectory[trajectory.length - 1]
    lastPoint.sub(origin).setLength(radius).add(origin)
    const landing = camera.localToWorld(position.clone()).sub(centre).normalize()
    return walkHome(animal, landing, centre, radius, time + (trajectory.length - 1) * interval, time)
  }

  function advance(time: number) {
    if (trajectory.length) {
      const frame = (time - released) / interval
      const i = Math.floor(frame)
      if (i >= trajectory.length - 1) return 'walking'
      position.lerpVectors(trajectory[i], trajectory[i + 1], frame - i)
    }
    camera.localToWorld(model.position.copy(position))
    radial.subVectors(model.position, centre).normalize()
    model.quaternion.copy(tilt.setFromUnitVectors(normal, radial)).multiply(facing)
    if (!trajectory.length) {
      const swing =
        0.08 * Math.sin((time - now) * 0.009) + 0.015 * velocity.x * Math.exp(-(time - lastMove) / 110)
      model.rotateZ(T.MathUtils.clamp(swing, -0.24, 0.24))
    }
    return trajectory.length ? 'flying' : 'held'
  }

  return { animal, move, release, advance }
}
