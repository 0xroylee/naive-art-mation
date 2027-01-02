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
  const { model, normal, facing } = animal
  const scale = model.scale.y
  const hand = radius + 2 * scale
  const grip = 0.75 * scale
  const shell = hand + grip
  const start = model.position.distanceTo(centre)
  const radial = model.position.clone().sub(centre).normalize()
  const velocity = new T.Vector3()
  const tilt = new T.Quaternion()
  const trajectory: T.Vector3[] = []
  const interval = 1000 / 120
  let lastMove = now
  let released = 0

  // Keep the torso under the same point relative to the finger after the rise.
  const offset = centre.clone().addScaledVector(radial, shell).project(camera)
  offset.x -= 2 * at.x - 1
  offset.y -= 1 - 2 * at.y
  const eye = camera.position.clone().sub(centre)
  const distance = eye.length()
  const towardEye = eye.clone().normalize()
  const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)

  // At grazing angle g the ray misses the centre by shell * cos(g).
  // The triangle at the centre subtends acos(shell * cos(g) / distance) - g.
  const grazing = T.MathUtils.degToRad(4)
  const reach = shell * Math.cos(grazing)
  const near = Math.acos(reach / distance) - grazing
  const lifted = radial.angleTo(towardEye)
  const far = Math.max(lifted, Math.acos(radius / distance) - 0.25 / radius)
  const back = Math.cos(far)
  const cone = Math.sqrt(distance ** 2 - reach ** 2)
  const origin = camera.worldToLocal(centre.clone())

  function cast(u: number, y: number) {
    // Solve dot((u,v,-1), origin) = cone * length((u,v,-1)) for the upper rim.
    const a = cone ** 2 - origin.y ** 2
    const b = origin.y * origin.z
    const c = cone ** 2 * (1 + u * u) - origin.z ** 2
    const rim = -c / (b + Math.sqrt(b * b - a * c))
    const aim = (1 - 2 * y + offset.y) * slope
    const v = T.MathUtils.clamp(aim, -slope, rim)
    const ray = new T.Vector3(u, v, -1).normalize().applyQuaternion(camera.quaternion)
    const along = -ray.dot(eye)
    const hit = ray
      .multiplyScalar(along - Math.sqrt(along ** 2 + shell ** 2 - distance ** 2))
      .add(eye)
      .normalize()

    // Above the rim, 15% of the canvas spans the remaining ground arc.
    // Rotate in the plane of the eye, the centre and the rim point.
    const push = T.MathUtils.clamp((aim - rim) / (2 * slope * 0.15), 0, 1)
    if (!push) return hit
    const depth = near + push * (far - near)
    return hit
      .projectOnPlane(towardEye)
      .setLength(Math.sin(depth))
      .addScaledVector(towardEye, Math.cos(depth))
  }

  const side = slope * camera.aspect
  const bottom = new T.Vector3(0, 1, -slope).applyQuaternion(camera.quaternion).normalize()
  // Reserve room for the feet at touchdown and the wool at hand height.
  const front = (eye.dot(bottom) + (0.45 * scale) / Math.hypot(1, slope)) / radius
  const sides = [-1, 1].map((sign) =>
    new T.Vector3(sign, 0, -side).applyQuaternion(camera.quaternion).normalize(),
  )

  function sideLimit(axis: T.Vector3, height: number) {
    return (eye.dot(axis) + (3.25 * scale) / Math.hypot(1, side)) / Math.max(hand, height)
  }

  // Stop at the first side contact along the pointer's screen row.
  // A ray beyond the side can otherwise push the sheep behind the hill.
  function pointer({ x, y }: Point) {
    const u = T.MathUtils.clamp(2 * x - 1 + offset.x, -1, 1) * side
    const hit = cast(u, y)
    const axis = sides[u > 0 ? 0 : 1]
    const limit = sideLimit(axis, hand)
    if (hit.dot(axis) >= limit) return hit
    let inside = 0
    let outside = u
    for (let i = 0; i < 16; i++) {
      const mid = (inside + outside) / 2
      if (cast(mid, y).dot(axis) >= limit) inside = mid
      else outside = mid
    }
    return cast(inside, y)
  }

  // Each wall cuts a circle out of the sphere. Move to the nearest point
  // on that circle and reflect only the outward part of the ground speed.
  function bounds(direction: T.Vector3, height: number, speed?: T.Vector3) {
    function wall(axis: T.Vector3, limit: number) {
      if (direction.dot(axis) >= limit) return
      direction
        .projectOnPlane(axis)
        .setLength(Math.sqrt(1 - limit ** 2))
        .addScaledVector(axis, limit)
      if (!speed) return
      const inward = axis.clone().projectOnPlane(direction).normalize()
      const across = speed.dot(inward)
      if (across < 0) speed.addScaledVector(inward, -1.35 * across)
    }
    // Near a corner the side correction can cross the rim again.
    for (let pass = 0; pass < 10; pass++) {
      const previous = direction.clone()
      wall(bottom, front)
      wall(towardEye, back)
      for (const axis of sides) {
        wall(axis, sideLimit(axis, height))
      }
      if (previous.distanceToSquared(direction) < 1e-18) break
    }
  }

  // A correction to the playable area must not contribute to the flick.
  let beyondNear = lifted > near
  const previousGrip = beyondNear ? radial.clone() : pointer(at)
  bounds(previousGrip, hand)

  function move(point: Point, time: number) {
    const next = pointer(point)
    // A sheep lifted beyond the near intersection must not jump forward
    // on the first upward stroke. Resume normal tracking once it catches up.
    if (
      beyondNear &&
      at.y - point.y >= Math.abs(point.x - at.x) * camera.aspect &&
      next.angleTo(towardEye) < lifted
    ) {
      next.copy(radial)
    } else {
      beyondNear = false
    }
    bounds(next, hand)
    const ms = Math.max(4, time - lastMove)
    const speed = next
      .clone()
      .sub(previousGrip)
      .multiplyScalar((1000 * radius) / Math.min(ms, 56))
    velocity.lerp(speed, 1 - Math.exp(-ms / 48)).projectOnPlane(next)
    radial.copy(next)
    previousGrip.copy(next)
    lastMove = time
  }

  function lift(time: number) {
    return T.MathUtils.lerp(start, hand, T.MathUtils.smoothstep(time - now, 0, 150))
  }

  function release(cancel: boolean, time: number) {
    velocity.multiplyScalar(cancel ? 0 : Math.exp(-(time - lastMove) / 70)).clampLength(0, 8)
    if (velocity.length() < 0.01) velocity.setScalar(0)
    const speed = velocity.length()
    let height = Math.max(radius, lift(time))
    // Leave the same three scales of headroom even at the highest point.
    const top = new T.Vector3(0, -1, -slope).applyQuaternion(camera.quaternion).normalize()
    const ceiling = -eye.dot(top) - (3 * scale) / Math.hypot(1, slope)
    const apex = speed === 0 ? 0 : Math.min(0.15 + 0.85 * (speed / 8) ** 2, Math.max(0, ceiling - height))
    let rise = Math.sqrt(28 * apex)
    released = time
    // Preview the whole arc so neighbours can clear the landing before touchdown.
    trajectory.push(centre.clone().addScaledVector(radial, height))
    do {
      height += (rise - 7 / 120) / 120
      rise -= 14 / 120
      const next = radial
        .clone()
        .addScaledVector(velocity, 1 / (120 * radius))
        .normalize()
      if (speed > 0) bounds(next, height, velocity)
      // Without drag a flick traverses the narrow frame several times.
      // Give ground speed a 250 ms decay time, independent of radial gravity.
      velocity.projectOnPlane(next).multiplyScalar(Math.exp(-4 / 120))
      radial.copy(next)
      trajectory.push(centre.clone().addScaledVector(radial, Math.max(radius, height)))
    } while (height > radius)
    return walkHome(animal, radial.clone(), centre, radius, time + (trajectory.length - 1) * interval, time)
  }

  function advance(time: number) {
    if (trajectory.length) {
      const frame = (time - released) / interval
      const i = Math.floor(frame)
      if (i >= trajectory.length - 1) return 'walking'
      model.position.lerpVectors(trajectory[i], trajectory[i + 1], frame - i)
      radial.subVectors(model.position, centre).normalize()
    } else {
      model.position.copy(centre).addScaledVector(radial, lift(time))
    }
    model.quaternion.copy(tilt.setFromUnitVectors(normal, radial)).multiply(facing)
    if (!trajectory.length) {
      const swing =
        0.08 * Math.sin(Math.max(0, time - now - 150) * 0.009) +
        0.015 * velocity.dot(right) * Math.exp(-(time - lastMove) / 110)
      // Swing around the grip so the torso stays put.
      model.position.addScaledVector(radial, grip)
      model.rotateZ(T.MathUtils.clamp(swing, -0.24, 0.24))
      model.translateY(-grip)
    }
    return trajectory.length ? 'flying' : 'held'
  }

  return { animal, move, release, advance }
}
