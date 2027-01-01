import { expect, test } from 'bun:test'
import { Group, Quaternion, Vector3 } from 'three'
import { skyLight } from '../src/environment'
import { bindBody, bindLimb } from '../src/rig'
import { twoBone } from '../src/two-bone'

test('flat and nested pivots keep their authored positions and side conventions', () => {
  const model = new Group()
  const pivot = (name: string, x: number, y: number, parent = model) => {
    const part = new Group()
    part.name = name
    part.position.set(x, y, 0)
    parent.add(part)
    return part
  }
  const body = pivot('body', 0, 1)
  const head = pivot('head', 0, 0.5, body)
  for (const [suffix, x] of [
    ['L', 0.2],
    ['R', -0.2],
  ] as const) {
    pivot('eye' + suffix, x / 2, 0.1, head)
    for (const [i, prefix] of ['shoulder', 'elbow', 'hand', 'hip', 'knee', 'foot'].entries()) {
      pivot(prefix + suffix, x, 1.2 - 0.2 * i)
    }
  }
  const hand = model.getObjectByName('handL')!
  const position = hand.getWorldPosition(new Vector3())
  const { sides } = bindBody(model)
  expect(sides.map(({ sign }) => sign)).toEqual([1, -1])
  expect(hand.parent).toBe(sides[0].elbow)
  expect(hand.getWorldPosition(new Vector3()).distanceTo(position)).toBeLessThan(1e-10)
  expect(head.position.y).toBe(0.5)
  expect(() => bindBody(model, 'torso')).toThrow('pelvis')
})

test('coincident targets and parallel guides retain length at both reach limits', () => {
  const arm = twoBone(0.24, 0.2, { min: 0.12, max: 0.4 })
  const origin = new Vector3()
  const pole = new Vector3(0, -1, 0)
  for (const y of [0, -2, -0.3, 0]) {
    arm.solve(origin, new Vector3(0, y, 0), pole)
    expect(arm.upper.length()).toBeCloseTo(0.24, 9)
    expect(arm.lower.length()).toBeCloseTo(0.2, 9)
    const end = arm.upper.clone().add(arm.lower)
    expect(end.y).toBeCloseTo(y === 0 ? -0.12 : Math.max(y, -0.4), 9)
    expect(end.x).toBeCloseTo(0, 9)
  }
  expect(() => twoBone(0.24, 0)).toThrow('nonzero')
  expect(() => twoBone(0.24, 0.2, { min: 0, max: 0.45 })).toThrow('reach')
  expect(() => twoBone(0.24, 0.2, { angles: [180, 24] })).toThrow('angles')
})

test('scaled off-axis arms keep the wrist orientation and socket size', () => {
  const shoulder = new Group()
  const elbow = new Group()
  const wrist = new Group()
  shoulder.add(elbow)
  elbow.add(wrist)
  shoulder.position.set(0.15, 1, 0)
  elbow.position.set(0.02, -0.25, 0)
  wrist.position.set(-0.01, -0.22, 0.01)
  const arm = bindLimb(shoulder, elbow, wrist, { angles: [30, 166] })
  const target = new Vector3(0.21, 0.82, 0.3)
  const orientation = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.65)
  for (const scale of [0.9, 1.1, 1]) {
    arm.solve(scale, target, new Vector3(1, 0, 0), orientation)
    expect(wrist.getWorldPosition(new Vector3()).distanceTo(target)).toBeLessThan(1e-8)
    expect(wrist.getWorldQuaternion(new Quaternion()).angleTo(orientation)).toBeLessThan(1e-7)
    expect(wrist.getWorldScale(new Vector3()).distanceTo(new Vector3(1, 1, 1))).toBeLessThan(1e-8)
  }
})

test('outdoor shadows point away from the disc and shorten as the light rises', () => {
  for (const bearing of [-30, -17, 0, 17, 30]) {
    let previous = Infinity
    for (const elevation of [5, 28, 74, 80]) {
      const { direction, discPosition } = skyLight(elevation, bearing)
      expect(direction.length()).toBeCloseTo(1)
      const shadow = direction
        .clone()
        .multiplyScalar(-1.7 / direction.y)
        .setY(0)
      expect(shadow.z).toBeGreaterThan(0)
      expect(Math.sign(discPosition.x)).toBe(Math.sign(bearing))
      expect(shadow.length()).toBeCloseTo(1.7 / Math.tan((elevation * Math.PI) / 180))
      expect(shadow.length()).toBeLessThan(previous)
      previous = shadow.length()
      expect(shadow.normalize().dot(discPosition.setY(0).normalize())).toBeCloseTo(-1)
    }
  }
})
