import { expect, spyOn, test } from 'bun:test'
import { Object3D, Quaternion, Vector3 } from 'three'
import * as stage from '@naive-art-mation/stage'
import { glove, localPoint, poses, sleeve } from '@naive-art-mation/stage/hands'
import {
  aimStream,
  arc,
  handoffSpace,
  parabolicFlight,
  recoil,
  sampleKeys,
} from '@naive-art-mation/stage/choreo'

const names = ['SoftHand', 'CloseHand', 'OfferHand'] as const

function node(parent: Object3D, name: string, x = 0, y = 0, z = 0) {
  const child = new Object3D()
  child.name = name
  child.position.set(x, y, z)
  parent.add(child)
  return child
}

function hand() {
  const root = new Object3D()
  for (const name of names) {
    const pose = node(root, name, 1, 2, 3)
    pose.rotation.y = 0.25
    node(pose, name + 'Socket', -8, -3, 4)
    if (name !== 'SoftHand') node(pose, name + 'Target', 7, 2, 1)
  }
  return root
}

test('root and subpaths expose the same binders and samplers', () => {
  for (const [name, fn] of Object.entries({
    glove,
    localPoint,
    poses,
    sleeve,
    aimStream,
    arc,
    handoffSpace,
    parabolicFlight,
    recoil,
    sampleKeys,
  })) {
    expect(Reflect.get(stage, name)).toBe(fn)
  }
})

test('pose selection reuses records and defaults missing targets to the pose origin', () => {
  const root = hand()
  const select = poses(root, names)
  const soft = select('SoftHand')
  expect(soft.target.toArray()).toEqual([1, 2, 3])
  select('OfferHand')
  expect(soft.pose.visible).toBe(false)
  expect(select('SoftHand')).toBe(soft)
  expect(root.children.map((part) => part.visible)).toEqual([true, false, false])
  expect(() => poses(root, ['Missing'])).toThrow('Missing')
})

test('mirrored targets and authored cuff tips stay seated across 361 frames in both unit systems', () => {
  for (const side of [-1, 1] as const) {
    for (const unit of [1, 0.01]) {
      const root = hand()
      const cuff = new Object3D()
      const elbow = new Object3D()
      const arm = sleeve(
        new Vector3(side * 60, 70, 0).multiplyScalar(unit),
        new Object3D(),
        elbow,
        new Object3D(),
        cuff,
        unit === 1 ? undefined : { length: 0.88, cuffHalf: 0.06, overlap: 0.05, clearance: 0.18 },
      )
      const place = glove(root, names, side, arm)
      const point = new Vector3()
      const contact = new Vector3()
      const tip = new Vector3(0, 6 * unit, 0)
      const wrist = new Vector3()
      for (let i = 0; i <= 360; i++) {
        const t = (i * Math.PI) / 180
        const name = names[i % names.length]
        contact.set(70 * Math.sin(t), 55 * Math.cos(t), 40 + t).multiplyScalar(unit)
        const scale = unit * (1 + 0.1 * Math.cos(t))
        place(name, contact, t, t / 3, -t / 2, scale)
        expect(root.scale.x).toBe(-side * scale)
        expect(root.rotation.order).toBe('ZXY')
        const target = root.getObjectByName(name + 'Target') ?? root.getObjectByName(name)!
        expect(target.getWorldPosition(point).distanceTo(contact)).toBeLessThan(1e-4)
        root.getObjectByName(name + 'Socket')!.getWorldPosition(wrist)
        expect(localPoint(cuff, tip, point).distanceTo(wrist)).toBeLessThan(1e-4)
        expect(elbow.position.z).toBeGreaterThanOrEqual(unit * 18)
      }
    }
  }
})

const frames = [
  [0, 1, 2],
  [1, 5, 10],
  [2, 0, 3],
] as const

test('smooth keys preserve their midpoint when the time span overflows', () => {
  const wideFrames = [
    [-1e308, 0],
    [1e308, 1],
  ]
  expect(sampleKeys(0, wideFrames)).toEqual([0.5])
  expect(sampleKeys(5e307, wideFrames)).toEqual([0.84375])
})

test('clamped flights, impulse and smooth keys match analytical values', () => {
  expect(arc(-1)).toBe(0)
  expect(arc(1.1)).toBe(0)
  expect(arc(0.5)).toBe(1)
  expect(recoil(-1)).toBe(0)
  expect(recoil(100)).toBeCloseTo(Math.sin(2.4) * Math.exp(-100 / 172), 12)
  expect(recoil(1, 2, 3)).toBeCloseTo(Math.sin(2) * Math.exp(-1 / 3), 12)
  expect(sampleKeys(-1, frames)).toEqual([1, 2])
  expect(sampleKeys(3, frames)).toEqual([0, 3])
  const out: number[] = []
  expect(sampleKeys(0.25, frames, out)).toBe(out)
  expect(out).toEqual([1.625, 3.25])
  const a = new Vector3()
  const b = new Vector3(4, 2, 6)
  const p = new Vector3()
  expect(parabolicFlight(a, b, 0.5, 10, p)).toBe(p)
  expect(p.toArray()).toEqual([2, 11, 3])
  expect(parabolicFlight(a, b, 2, 10, p)).toEqual(b)
})

test('pour endpoints follow the tail and head, disappearing on empty spans', () => {
  const mesh = new Object3D()
  const a = new Vector3(2, 6, 3)
  const b = new Vector3(8, -2, 6)
  expect(aimStream(mesh, a, b, 0.75, 0.25)).toBe(true)
  for (const y of [-0.5, 0.5]) {
    const end = mesh.localToWorld(new Vector3(0, y, 0))
    expect(end.distanceTo(new Vector3().lerpVectors(a, b, 0.5 + y / 2))).toBeLessThan(1e-6)
  }
  expect(aimStream(mesh, a, b, 0.2, 0.4)).toBe(false)
  expect(aimStream(mesh, a, a, 1, 0)).toBe(false)
  expect(mesh.visible).toBe(false)
})

test('moving socket blends into prop parent coordinates without reparenting', () => {
  const scene = new Object3D()
  scene.rotation.y = 0.7
  const pivot = node(scene, 'pivot', 1, 2, 3)
  pivot.rotation.z = Math.PI / 2
  pivot.scale.setScalar(2)
  const socket = node(pivot, 'socket', 1)
  const prop = node(scene, 'prop')
  const offset = new Vector3(1, 0, 0)
  const rot = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.2)
  const target = new Quaternion().multiplyQuaternions(pivot.quaternion, rot)
  for (const w of [0, 0.5, 1]) {
    handoffSpace(prop, new Vector3(), new Quaternion(), socket, offset, rot, w)
    expect(prop.parent).toBe(scene)
    expect(prop.position.distanceTo(new Vector3(1, 6, 3).multiplyScalar(w))).toBeLessThan(1e-6)
    expect(prop.quaternion.angleTo(new Quaternion().slerp(target, w))).toBeLessThan(1e-6)
  }
})

test('reverse and random seeks reproduce every sampler without cloning math objects', () => {
  const from = new Vector3(2, 9, 3),
    to = new Vector3(1, 5, -4),
    flight = new Vector3()
  const stream = new Object3D(),
    prop = new Object3D(),
    socket = new Object3D()
  const rotation = new Quaternion()
  const channels: number[] = []
  const root = hand(),
    cuff = new Object3D()
  const place = glove(root, names, 1, sleeve(from, new Object3D(), new Object3D(), new Object3D(), cuff))
  function seek(i: number) {
    const t = i / 100
    sampleKeys(2 * t, frames, channels)
    parabolicFlight(from, to, t, channels[1], flight)
    socket.rotation.x = recoil(t * 250)
    socket.position.x = arc(t)
    aimStream(stream, flight, to, t * 2, t * 2 - 1)
    handoffSpace(prop, flight, rotation, socket, from, rotation, t)
    place(names[i % 3], prop.position, t)
    return [channels.slice(), socket, prop, stream, root, cuff].map((value) =>
      value instanceof Object3D
        ? [
            value.visible,
            ...value.position.toArray(),
            ...value.quaternion.toArray(),
            ...value.scale.toArray(),
          ]
        : value,
    )
  }
  const forward = Array.from({ length: 101 }, (_, i) => seek(i))
  const vectors = spyOn(Vector3.prototype, 'clone')
  const rotations = spyOn(Quaternion.prototype, 'clone')
  try {
    for (let i = 100; i >= 0; i--) expect(seek(i)).toEqual(forward[i])
    let seed = 831
    for (let i = 0; i < 500; i++) {
      seed = (seed * 16807) % 2147483647
      const frame = seed % 101
      expect(seek(frame)).toEqual(forward[frame])
    }
    expect(vectors).not.toHaveBeenCalled()
    expect(rotations).not.toHaveBeenCalled()
  } finally {
    vectors.mockRestore()
    rotations.mockRestore()
  }
})
