import { expect, test } from 'bun:test'
import * as T from 'three'
import { liftSheep, type Point } from './flight'

const radius = 7.8
const centre = new T.Vector3(0, -radius, 0)
const up = new T.Vector3(0, 1, 0)
const pixels = 720

function ground(x: number, z: number) {
  return new T.Vector3(x, Math.sqrt(radius ** 2 - x ** 2 - z ** 2), z)
}

function catchAt(aspect: number, scale: number, x: number, z: number) {
  const camera = new T.PerspectiveCamera(36, aspect, 0.1, 200)
  camera.position.set(0, 1.25, 8.2)
  camera.lookAt(0, 0.15, 0)
  camera.updateMatrixWorld()
  const model = new T.Object3D()
  model.scale.setScalar(scale)
  const normal = ground(x, z).normalize()
  const home = model.position.copy(centre).addScaledVector(normal, radius).clone()
  const facing = model.quaternion.setFromUnitVectors(up, normal).clone()
  const body = () => model.localToWorld(new T.Vector3(0, 0.75, 0))
  const screen = (p: T.Vector3) => {
    const projected = p.clone().project(camera)
    return new T.Vector2((1 + projected.x) / 2, (1 - projected.y) / 2)
  }
  const press = screen(body()).add(new T.Vector2(0.01, -0.01))
  const flight = liftSheep({ model, home, normal, facing }, press, camera, centre, radius, 0)
  flight.advance(150)
  const offset = screen(body()).sub(press)
  const shell = radius + 2.75 * scale
  const target = (point: T.Vector3) => screen(point.clone().setLength(shell).add(centre)).sub(offset)
  const feet = () => body().sub(centre).setLength(radius)
  function drag(point: Point, time: number) {
    flight.move(point, time)
    flight.advance(time)
    return feet()
  }
  function checkVisible(point: T.Vector3) {
    const projected = point.clone().project(camera)
    expect(Math.max(Math.abs(projected.x), Math.abs(projected.y))).toBeLessThan(1)
  }
  const eye = camera.position.clone().sub(centre)
  const crest = radius * Math.acos(radius / eye.length())
  const arc = (point: T.Vector3) => radius * point.angleTo(eye)
  const far = Math.max(arc(normal), crest - 0.25)
  // Locate the centre-line transition independently by measuring incidence.
  function rim() {
    let lo = -1
    let hi = 1
    for (let i = 0; i < 40; i++) {
      const depth = (lo + hi) / 2
      const n = ground(0, depth).normalize()
      const ray = eye.clone().addScaledVector(n, -shell)
      if (T.MathUtils.radToDeg(ray.angleTo(n)) > 86) lo = depth
      else hi = depth
    }
    return target(ground(0, hi))
  }
  function drop(time: number, cancel = false) {
    const walk = flight.release(cancel, time)
    const path: T.Vector3[] = []
    for (let ms = 0; ms < 1500; ms += 5) {
      if (flight.advance(time + ms) === 'walking') {
        walk.advance(time + ms)
        const cameraPoint = camera.worldToLocal(model.position.clone())
        const half = -cameraPoint.z * Math.tan(Math.PI / 10)
        expect(half * aspect - Math.abs(cameraPoint.x)).toBeGreaterThanOrEqual(3.25 * scale - 1e-6)
        expect(half + cameraPoint.y).toBeGreaterThanOrEqual(0.45 * scale - 1e-6)
        checkVisible(model.position)
        checkVisible(body())
        const land = model.position.clone().sub(centre)
        expect(arc(land)).toBeLessThanOrEqual(far + 1e-6)
        return { land, ms, path }
      }
      checkVisible(body())
      path.push(model.position.clone().sub(centre))
    }
    throw new Error('Still flying after 1.5 seconds')
  }
  return { press, body, model, screen, offset, target, drag, drop, arc, far, rim, checkVisible }
}

for (const aspect of [1.5, 0.9]) {
  for (const scale of [0.35, 0.23]) {
    const label = `${aspect} / ${scale === 0.35 ? 'Pip' : 'flock'}`
    for (const [x, z] of [
      [0, 2.31],
      [0, -2.31],
      [1.1, 1.54],
      [0, 0],
    ]) {
      test(`${label} at ${x},${z} rises in place and follows the grip to the skyline`, () => {
        const s = catchAt(aspect, scale, x, z)
        const initial = s.model.position.clone().sub(centre).setLength(radius)
        expect(initial.distanceTo(ground(x, z))).toBeLessThan(0.02)
        expect(s.body().distanceTo(centre)).toBeCloseTo(radius + 2.75 * scale)
        let error = 0
        let time = 150
        for (const depth of [0.9, 1.5, 2, 2.7, 3.2]) {
          for (const side of [-0.2, 0, 0.2]) {
            const pointer = s.target(ground(side, depth))
            s.drag(pointer, (time += 16))
            const diff = s.screen(s.body()).sub(pointer).sub(s.offset)
            error = Math.max(error, Math.hypot(diff.x * aspect, diff.y) * pixels)
          }
        }
        expect(error).toBeLessThan(2)
        const back = s.drag({ x: s.press.x, y: s.press.y - 0.3 }, (time += 16))
        if (z === 2.31) expect(back.z).toBeLessThanOrEqual(z - 0.8)
        else expect(s.arc(back)).toBeCloseTo(s.far, 5)
        const sky = s.drag({ x: s.press.x, y: 0 }, (time += 16))
        s.checkVisible(s.body())
        if (z >= 0) expect(sky.z).toBeGreaterThan(-1.1)
        expect(s.arc(sky)).toBeCloseTo(s.far, 5)
        const front = s.drag({ x: s.press.x, y: s.press.y + 0.2 }, (time += 16))
        expect(front.z).toBeGreaterThan(z)
        const { land } = s.drop(time, true)
        expect(land.distanceTo(front)).toBeLessThan(0.05)
        console.log(label, x, z, 'up/down/error', ...[back.z, front.z, error].map((n) => n.toFixed(4)))
      })
    }
    test(`${label} crossing the hilltop one pixel at a time never jumps or reverses`, () => {
      const s = catchAt(aspect, scale, 0, 2.31)
      const rim = s.rim()
      let last = s.drag({ x: rim.x, y: rim.y + 10 / pixels }, 200)
      let biggest = 0
      let push = 0
      for (let i = -9; i <= 110; i++) {
        const next = s.drag({ x: rim.x, y: rim.y - i / pixels }, 400 + i * 16)
        expect(next.z).toBeLessThanOrEqual(last.z + 1e-8)
        const step = next.distanceTo(last)
        biggest = Math.max(biggest, step)
        if (i > 0) push = Math.max(push, step)
        last = next
      }
      expect(biggest).toBeLessThanOrEqual(0.1)
      expect(push).toBeLessThanOrEqual(0.02)
      expect(s.arc(last)).toBeCloseTo(s.far, 5)
      console.log(label, 'max step / push', biggest, push)
    })
    test(`${label} pushing from home lands above the starting body`, () => {
      const s = catchAt(aspect, scale, 0, 0)
      const homeY = s.press.y + 0.01
      const short = s.drag({ x: s.press.x, y: s.press.y - 0.1 }, 250)
      expect(short.z).toBeLessThan(-0.2)
      const far = s.drag({ x: s.press.x, y: s.press.y - 0.3 }, 350)
      expect(s.arc(far)).toBeCloseTo(s.far, 5)
      const { land } = s.drop(1400)
      expect(land.distanceTo(far)).toBeLessThan(0.05)
      const higher = homeY - s.screen(s.body()).y
      expect(higher).toBeGreaterThanOrEqual(0.005)
      const flick = catchAt(aspect, scale, 0, 0)
      for (let i = 1; i <= 5; i++) flick.drag({ x: flick.press.x, y: flick.press.y - 0.02 * i }, 150 + 16 * i)
      const thrown = flick.drop(230)
      console.log(label, '10% / 30% / higher / flick', short.z, far.z, higher, thrown.land.z)
      expect(thrown.land.z).toBeLessThan(-0.3)
    })
    test(`${label} the back row can be pulled forward but never pushed past its start`, () => {
      const s = catchAt(aspect, scale, 0, -2.31)
      const first = s.drag({ x: s.press.x, y: s.press.y - 1 / pixels }, 166)
      expect(first.z).toBeCloseTo(-2.31, 5)
      const back = s.drag({ x: s.press.x, y: s.press.y - 0.1 }, 200)
      expect(back.z).toBeCloseTo(-2.31, 5)
      const front = s.drag({ x: s.press.x, y: s.press.y + 0.2 }, 300)
      expect(front.z).toBeGreaterThan(back.z)
    })
    test(`${label} corner drops stay inside both frame edges`, () => {
      for (const x of [0, 1]) {
        for (const y of [0, 1]) {
          const s = catchAt(aspect, scale, 0, 1.55)
          const edge = s.drag({ x, y }, 200)
          s.checkVisible(s.body())
          const { land } = s.drop(200, true)
          expect(land.distanceTo(edge)).toBeLessThan(0.05)
        }
      }
    })
    test(`${label} flicks land in four directions and rebound from the edge`, () => {
      for (const [dx, dz] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        const s = catchAt(aspect, scale, 0, 1.55)
        const release = ground(-0.25 * dx, dx ? 0.85 : 1.55)
        const direction = new T.Vector3(dx, 0, dz).projectOnPlane(release).normalize()
        // One 56 ms stroke from rest, accounting for the 48 ms smoothing window.
        const travel = (6 * 0.056) / (1 - Math.exp(-56 / 48))
        const from = release
          .clone()
          .setLength(Math.sqrt(radius ** 2 - travel ** 2))
          .addScaledVector(direction, -travel)
        s.drag(s.target(from), 200)
        s.drag(s.target(from), 1400)
        s.drag(s.target(release), 1456)
        const { land, ms } = s.drop(1456)
        const delta = land.sub(release)
        console.log(label, dx, dz, 'dx/dz/ms', delta.x.toFixed(3), delta.z.toFixed(3), ms)
        expect(delta.x * dx + delta.z * dz).toBeGreaterThanOrEqual(0.8)
      }
      const s = catchAt(aspect, scale, 0, 1.55)
      const edge = s.drag({ x: 1, y: s.press.y }, 200)
      const { land, path, ms } = s.drop(200)
      const apex = Math.max(...path.map((p) => p.length())) - (radius + 2 * scale)
      expect(apex).toBeGreaterThanOrEqual(0.15)
      expect(apex).toBeLessThanOrEqual(1.001)
      // At the sloping side wall a rebound can travel farther back into
      // a wider part of the frame. Compare x on screen at hand height.
      expect(s.target(path[5]).x).toBeLessThan(s.target(edge).x)
      expect(land.x).toBeLessThan(edge.x)
      // Also strike the wall from the same ground depth to isolate lateral rebound.
      const lateral = catchAt(aspect, scale, 0, 1.55)
      const from = lateral.target(ground(0, edge.z))
      lateral.drag(from, 200)
      lateral.drag(from, 1400)
      lateral.drag({ x: 1, y: lateral.press.y }, 1456)
      const rebound = lateral.drop(1456)
      expect(rebound.path[5].setLength(radius).x).toBeLessThan(edge.x)
      expect(rebound.land.x).toBeLessThan(edge.x)
      console.log(label, 'bounce', edge.x, land.x, ms, 'apex', apex)
    })
  }
}
