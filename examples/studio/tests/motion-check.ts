import { expect, test } from 'bun:test'
import { MathUtils, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bindKen } from '../src/motion'

const controls = { headScale: 1, shoulderScale: 1, skeleton: false, gaze: 0 }
async function load() {
  const file = new URL('../public/models/ken.glb', import.meta.url)
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), '')
  const node = (name: string) => scene.getObjectByName(name)!
  const point = (name: string) => node(name).getWorldPosition(new Vector3())
  const rig = bindKen(scene)
  return { ...rig, node, point }
}

test('arms stay rigid and feet stay planted at 60 fps at every corner of the size controls', async () => {
  const { pose, point, node, hand } = await load()
  const limbs = ['L', 'R'].map((side) => {
    const elbow = point('elbow' + side)
    return {
      side,
      upper: elbow.distanceTo(point('shoulder' + side)),
      lower: elbow.distanceTo(point('hand' + side)),
      foot: point('foot' + side),
    }
  })
  for (const headScale of [0.9, 1.1])
    for (const shoulderScale of [0.9, 1.1]) {
      let maxGap = 0
      for (let frame = 0; frame <= 360; frame++) {
        pose((frame * 1000) / 60, { ...controls, headScale, shoulderScale })
        for (const { side, upper, lower, foot } of limbs) {
          const elbow = point('elbow' + side)
          const a = point('shoulder' + side).sub(elbow)
          const b = point('hand' + side).sub(elbow)
          expect(a.length()).toBeCloseTo(upper, 6)
          expect(b.length()).toBeCloseTo(lower, 6)
          expect(point('foot' + side).distanceTo(foot)).toBeLessThan(1e-7)
          const angle = MathUtils.radToDeg(a.angleTo(b))
          expect(angle).toBeGreaterThan(33.99)
          expect(angle).toBeLessThan(166.01)
        }
        if (frame >= 330) {
          const tip = node('moustacheR').localToWorld(new Vector3(0.155, 0.016, -0.086))
          const palm = hand.localToWorld(new Vector3(0, -0.05, 0.025))
          maxGap = Math.max(maxGap, tip.distanceTo(palm))
        }
      }
      expect(maxGap).toBeLessThan(0.03)
    }
})

test('pupils lead the decoy, the raised shoulder holds, and the sneeze leaves a crooked moustache', async () => {
  const { pose, point, node, head } = await load()
  const at = (t: number) => pose(t, controls)
  at(0)
  const rest = point('shoulderR').y
  const eye = node('pupilL').position.x
  at(1100)
  expect(node('pupilL').position.x).toBeLessThan(eye - 0.015)
  expect(head.rotation.y).toBeCloseTo(0)
  at(1600)
  const raised = point('shoulderR').y
  expect(raised).toBeGreaterThan(rest + 0.08)
  at(2200)
  expect(point('shoulderR').y).toBeCloseTo(raised, 1)
  expect(head.rotation.y).toBeLessThan(-0.5)
  at(3000)
  expect(point('shoulderR').y).toBeCloseTo(rest, 1)
  at(3500)
  expect(node('pupilL').visible).toBe(false)
  expect(head.rotation.x).toBeLessThan(-0.15)
  at(3900)
  expect(head.rotation.x).toBeGreaterThan(0.35)
  at(6000)
  expect(node('moustacheR').rotation.z).toBeLessThan(-0.25)
  const end = point('handR')
  pose(1600, { headScale: 0.9, shoulderScale: 1.1, gaze: -1, skeleton: true })
  expect(node('Ken skeleton').visible).toBe(true)
  at(6000)
  expect(node('Ken skeleton').visible).toBe(false)
  expect(point('handR').distanceTo(end)).toBeLessThan(1e-7)
})

test('the pupils track inside the whites as the lids close, including both gaze extremes', async () => {
  const { node, pose } = await load()
  for (const gaze of [-1, 1]) {
    for (let frame = 0; frame <= 360; frame++) {
      pose((frame * 1000) / 60, { ...controls, gaze })
      for (const side of ['L', 'R']) {
        const pupil = node('pupil' + side)
        const eye = node('eye' + side)
        if (!pupil.visible) continue
        // Project the authored ellipsoids on the eye's local horizontal and vertical axes.
        const dx = Math.abs(pupil.position.x - eye.position.x)
        const dy = Math.abs(pupil.position.y - eye.position.y)
        expect(dx + 0.016 * pupil.scale.x).toBeLessThan(0.05 * eye.scale.x)
        expect(dy + 0.02 * pupil.scale.y).toBeLessThan(0.024 * eye.scale.y)
      }
    }
  }
})
