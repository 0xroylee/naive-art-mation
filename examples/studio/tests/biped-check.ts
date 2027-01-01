import { expect, test } from 'bun:test'
import { Raycaster, MathUtils, type Object3D, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindBiped } from '../src/biped'
import { sizes as controls, measurements, type Proportions } from '../src/dimensions'
import normal from '../src/recipe.json'

const limits = [0.9, 1.1]
function* costumes() {
  yield normal
  for (const shoulderScale of limits)
    for (const legScale of limits)
      for (const armScale of limits)
        for (const headScale of limits) yield { shoulderScale, armScale, legScale, headScale }
}

const angle = (a: Vector3, b: Vector3, c: Vector3) =>
  MathUtils.radToDeg(a.clone().sub(b).angleTo(c.clone().sub(b)))

async function load() {
  const loader = new GLTFLoader()
  const [model, cap, satchel, parcel] = await Promise.all(
    ['courier', 'cap', 'satchel', 'parcel'].map(async (name) => {
      const file = new URL(`../public/models/${name}.glb`, import.meta.url)
      return (await loader.parseAsync(await Bun.file(file).arrayBuffer(), '')).scene
    }),
  )
  const nodes = new Map<string, Object3D>()
  const node = (name: string) => nodes.get(name)!
  const point = (name: string) => new Vector3().setFromMatrixPosition(node(name).matrixWorld)
  const rig = bindBiped(model, { cap, satchel, parcel })
  model.traverse((object) => nodes.set(object.name, object))
  for (const name of measurements(normal).joints) expect(node(name)).toBeDefined()
  function checkLinks(sizes: ReturnType<typeof measurements>, carrying = true) {
    const { elbow: armLimits, knee: legLimits } = sizes.angleLimitsDeg
    expect(point('head').distanceTo(point('capMount')) * 1000).toBeCloseTo(sizes.neckToCapMm, 3)
    expect(point('shoulderL').distanceTo(point('shoulderR')) * 1000).toBeCloseTo(sizes.shoulderWidthMm, 3)
    for (const side of ['L', 'R']) {
      const shoulder = point('shoulder' + side)
      const elbow = point('elbow' + side)
      const wrist = point('hand' + side)
      const hip = point('hip' + side)
      const knee = point('knee' + side)
      const ankle = point('foot' + side)
      expect(shoulder.distanceTo(elbow) * 1000).toBeCloseTo(sizes.upperArmMm, 3)
      expect(elbow.distanceTo(wrist) * 1000).toBeCloseTo(sizes.forearmMm, 3)
      expect(hip.distanceTo(knee) * 1000).toBeCloseTo(sizes.thighMm, 3)
      expect(knee.distanceTo(ankle) * 1000).toBeCloseTo(sizes.shinMm, 3)
      const arm = angle(shoulder, elbow, wrist)
      const leg = angle(hip, knee, ankle)
      expect(arm).toBeGreaterThan(armLimits[0])
      expect(arm).toBeLessThan(armLimits[1])
      expect(leg).toBeGreaterThan(legLimits[0])
      expect(leg).toBeLessThan(legLimits[1])
      if (carrying) expect(point('grip' + side).distanceTo(point('contact' + side))).toBeLessThan(0.003)
    }
  }
  return { ...rig, node, point, checkLinks, cap, satchel, parcel }
}

test('reject invalid dimensions before posing or reporting measurements', async () => {
  const { pose } = await load()
  for (const name of controls) {
    for (const value of [0.899, 1.101, Number.NaN, Infinity]) {
      const sizes: Proportions = { ...normal, [name]: value }
      expect(() => measurements(sizes)).toThrow(name)
      expect(() => pose(0, { ...sizes, action: 'rest', skeleton: false, gaze: 0 })).toThrow(name)
    }
  }
})

test('the four key poses preserve measured links and both contacts at all size corners', async () => {
  const { pose, point, checkLinks } = await load()
  for (const sizes of costumes()) {
    const mm = measurements(sizes)
    const options = { ...sizes, skeleton: false, gaze: 0 }
    pose(0, { ...options, action: 'rest' })
    const soles = [point('soleL'), point('soleR')]
    const neck = point('head')
    const parcel = point('contactL')
    for (const action of ['rest', 'walk', 'bow', 'offer'] as const) {
      pose(0, { ...options, action })
      checkLinks(mm)
      if (action === 'walk') {
        expect(point('soleL').y).toBeGreaterThan(0.025)
        expect(Math.abs(point('soleR').y)).toBeLessThan(0.002)
      } else {
        for (const [index, side] of ['L', 'R'].entries()) {
          expect(Math.abs(point('sole' + side).y)).toBeLessThan(0.002)
          expect(point('sole' + side).distanceTo(soles[index])).toBeLessThan(0.002)
        }
      }
      if (action === 'bow') expect(point('head').z).toBeGreaterThan(neck.z + 0.18)
      if (action === 'offer') expect(point('contactL').z).toBeGreaterThan(parcel.z + 0.12)
    }
  }
})

test('props stay mounted and the overlay follows the current pose when seeking', async () => {
  const { pose, node, point, cap, satchel, parcel } = await load()
  const offer = { ...normal, action: 'offer', skeleton: false, gaze: 0 } as const
  pose(0, offer)
  const target = point('handR')
  expect(cap.parent).toBe(node('capMount'))
  expect(satchel.parent).toBe(node('satchelMount'))
  cap.visible = satchel.visible = parcel.visible = false
  pose(2300, { ...offer, headScale: 1.1, legScale: 0.9, action: 'bow', skeleton: true })
  expect(node('Courier skeleton').visible).toBe(true)
  pose(0, { ...offer, action: 'rest' })
  expect(point('handR').y).toBeLessThan(point('elbowR').y - 0.13)
  expect(point('handR').z).toBeLessThan(0.08)
  pose(0, offer)
  expect(node('Courier skeleton').visible).toBe(false)
  expect(point('handR').distanceTo(target)).toBeLessThan(1e-7)
  for (const prop of [cap, satchel, parcel]) expect(prop.visible).toBe(false)
})

test('three steps at 60 fps keep the supporting shoe planted and finish on the mark at every size', async () => {
  const { pose, point, checkLinks } = await load()
  for (const sizes of costumes()) {
    const mm = measurements(sizes)
    const options = { ...sizes, action: 'performance', gaze: 0, skeleton: false } as const
    pose(0, options)
    const start = point('pelvis')
    const plants = new Map<string, Vector3>()
    const strides: string[] = []
    for (let frame = 0; frame <= 360; frame++) {
      pose((frame * 1000) / 60, options)
      checkLinks(mm)
      for (const name of ['soleL', 'soleR']) {
        const sole = point(name)
        expect(sole.y).toBeGreaterThan(-0.002)
        if (sole.y > 1e-6) {
          if (plants.delete(name)) strides.push(name)
          continue
        }
        const ground = plants.get(name)
        if (ground) expect(ground.distanceTo(sole)).toBeLessThan(0.002)
        else plants.set(name, sole)
      }
      expect(plants.size).toBeGreaterThanOrEqual(frame >= 84 ? 2 : 1)
    }
    expect(strides).toEqual(['soleR', 'soleL', 'soleR'])
    expect(point('pelvis').z).toBeCloseTo(0, 6)
    expect(point('pelvis').z - start.z).toBeCloseTo((mm.thighMm + mm.shinMm) * 0.00096, 6)
  }
})

test('eyes lead the turn, close in the bow and reopen for the handoff', async () => {
  const { node, pose, point, head } = await load()
  const at = (ms: number, gaze = 0) => pose(ms, { ...normal, skeleton: false, gaze, action: 'performance' })
  at(0)
  const iris = node('pupilL').position.x
  at(1950)
  expect(node('pupilL').position.x).toBeGreaterThan(iris + 0.008)
  expect(Math.abs(head.rotation.y)).toBeLessThan(0.01)
  at(2230)
  expect(head.rotation.y).toBeGreaterThan(0.3)
  at(3220)
  expect(node('pupilR').visible).toBe(false)
  expect(node('torso').rotation.x).toBeGreaterThan(0.5)
  at(4100)
  const start = point('contactL')
  at(4950)
  expect(node('pupilR').visible).toBe(true)
  expect(point('contactL').z).toBeGreaterThan(start.z + 0.12)
  for (const gaze of [-1, 1]) {
    for (let frame = 0; frame <= 360; frame++) {
      at((frame * 1000) / 60, gaze)
      for (const side of ['L', 'R']) {
        const pupil = node('pupil' + side)
        const eye = node('eye' + side)
        if (!pupil.visible) continue
        expect(Math.abs(pupil.position.x - eye.position.x) + 0.01).toBeLessThan(0.031)
        expect(Math.abs(pupil.position.y - eye.position.y) + 0.013 * pupil.scale.y).toBeLessThan(
          0.018 * eye.scale.y,
        )
      }
    }
  }
})

test('individual actions loop with planted shoes and relaxed arms when carrying nothing', async () => {
  const { pose, point, checkLinks, parcel } = await load()
  parcel.visible = false
  const mm = measurements(normal)
  for (const action of ['walk', 'offer', 'bow'] as const) {
    const options = { ...normal, action, skeleton: false, gaze: 0 }
    pose(0, options)
    const first = point('handL')
    for (let frame = 0; frame <= 360; frame++) {
      pose((frame * 1000) / 60, options)
      checkLinks(mm, false)
      expect(Math.min(point('soleL').y, point('soleR').y)).toBeCloseTo(0, 4)
    }
    expect(point('handL').distanceTo(first)).toBeLessThan(1e-7)
  }
})

test('the jacket meets both upper sleeves across shoulder sizes', async () => {
  const { pose, node, point } = await load()
  const ray = new Raycaster()
  for (const size of costumes()) {
    for (const action of ['rest', 'walk', 'bow', 'offer'] as const) {
      pose(0, { ...size, action, gaze: 0, skeleton: false })
      for (const side of ['L', 'R']) {
        const shoulder = point('shoulder' + side)
        const center = point('shoulderL').lerp(point('shoulderR'), 0.5)
        const axis = shoulder.clone().sub(center).normalize()
        ray.set(center, axis)
        const sleeve = ray.intersectObject(node('upper' + side))[0]
        ray.set(center.clone().addScaledVector(axis, 0.4), axis.negate())
        const coat = ray.intersectObject(node('coat'))[0]
        expect(sleeve.distance + coat.distance).toBeLessThan(0.398)
      }
    }
  }
})
