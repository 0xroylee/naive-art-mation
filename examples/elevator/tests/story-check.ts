import { test, expect } from 'bun:test'
import { decide, sample, limit, duration, takes, type Route } from '../src/director'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, Mesh, Vector3 } from 'three'
import { paintCast } from '../src/paint'
import { bindKen } from '../src/ken'
import { bindRider } from '../src/rider'
import { bindDog } from '../src/dog'

test('two choices resolve to three outcomes and earlier poses never change', () => {
  for (const first of ['hide', 'sleep'] as const) {
    for (const second of ['share', 'wait'] as const) {
      const disguise = decide({}, first)
      const route = decide(disguise, second)
      expect(limit({})).toBe(12000)
      expect(limit(disguise)).toBe(21000)
      expect(limit(route)).toBe(36000)
      expect(route.ending).toBe(second === 'share' ? 'treat' : first === 'hide' ? 'sneeze' : 'nap')
      expect(sample(11800, route)).toEqual(sample(11800, {}))
      expect(sample(16000, route)).toEqual(sample(16000, disguise))
      expect(() => decide(route, 'hide')).toThrow()
    }
  }
})

test('Ken holds the false turn and each ending leaves a physical change', () => {
  const feint = sample(16300, {})
  expect(feint.ken.shrug).toBe(1)
  expect(feint.ken.turn).toBe(0)
  expect(sample(21000, {}).ken.shrug).toBe(0)
  expect(sample(duration, takes.sneeze).ken.crooked).toBe(1)
  expect(sample(duration, takes.nap).rider.crooked).toBe(1)
  expect(sample(duration, takes.treat).pass).toBe(1)
})

const load = async (name: string) =>
  (await new GLTFLoader().parseAsync(await Bun.file('public/models/' + name + '.glb').arrayBuffer(), ''))
    .scene

test('the cast holds arm lengths and deterministic grips across each 30 fps take', async () => {
  const [worker, boss, animal] = await Promise.all(['rider', 'ken', 'dog'].map(load))
  for (const model of [worker, boss, animal]) paintCast(model)
  const rider = bindRider(worker),
    ken = bindKen(boss),
    dog = bindDog(animal)
  const arms = [worker, boss].flatMap((model) =>
    ['L', 'R'].map((side) => {
      const position = (id: string) => model.getObjectByName(id + side)!.getWorldPosition(new Vector3())
      const lengths = () => [
        position('shoulder').distanceTo(position('elbow')),
        position('elbow').distanceTo(position('hand')),
      ]
      return { lengths, rest: lengths() }
    }),
  )
  function perform(ms: number, route: Route) {
    const pose = sample(ms, route)
    rider.pose(pose.rider)
    dog.pose(pose.dog)
    ken.pose(ms, pose.ken)
    return [rider.grip, dog.mouth, ken.head].map((node) => node.getWorldPosition(new Vector3()).toArray())
  }
  const initial = perform(0, {})
  for (const route of Object.values(takes)) {
    let maxDrift = 0
    for (let frame = 0; frame < 1080; frame++) {
      const points = perform((frame * 1000) / 30, route)
      if (!points.flat().every(Number.isFinite)) throw Error('Invalid pose at frame ' + frame)
      for (const { lengths, rest } of arms)
        lengths().forEach((v, i) => {
          maxDrift = Math.max(maxDrift, Math.abs(v - rest[i]))
        })
    }
    expect(maxDrift).toBeLessThan(0.00001)
    expect(perform(0, {})).toEqual(initial)
  }
})

test('the lineup keeps the tucked silhouette and the same painted finish across the cast', async () => {
  const maps = new Set()
  for (const id of ['ken', 'guard', 'clerk', 'rider', 'dog']) {
    const model = await load(id)
    paintCast(model)
    if (id === 'ken') {
      bindKen(model).pose(0, sample(0, {}).ken)
      const size = new Box3().setFromObject(model, true).getSize(new Vector3())
      expect(Math.abs(size.x / size.y - 0.48)).toBeLessThan(0.012)
    }
    model.traverse((node) => {
      if (!(node instanceof Mesh)) return
      maps.add(node.material.map)
      for (const channel of ['color', 'uv']) {
        const attr = node.geometry.getAttribute(channel)
        if (
          !attr ||
          attr.count !== node.geometry.getAttribute('position').count ||
          !attr.array.every(Number.isFinite)
        )
          throw Error('Invalid ' + channel + ' on ' + id + '/' + node.name)
      }
    })
  }
  expect(maps.size).toBe(1)
  expect([...maps][0]).toBeTruthy()
})

test('terrier proportions keep rigid legs, a reachable biscuit socket and grounded paws', async () => {
  const source = await load('dog')
  const extremes = [0.8, 1.2]
  for (const body of extremes) {
    for (const legs of extremes) {
      for (const head of extremes) {
        const model = source.clone()
        const dog = bindDog(model, { head, body, legs })
        const node = (name: string) => model.getObjectByName(name)!
        const point = (name: string) => node(name).getWorldPosition(new Vector3())
        const pose = (ms: number) => {
          dog.pose(sample(ms, takes.treat).dog)
          model.updateMatrixWorld(true)
        }
        pose(0)
        const rest = point('mouth')
        expect(point('frontL').z - point('hindL').z).toBeCloseTo(0.276 * body, 6)
        expect(point('hindL').y).toBeCloseTo(0.019 + 0.148 * legs, 6)
        // Both halves of the gait, partial and full begs, transfer and sit.
        for (const ms of [0, 5700, 6600, 8100, 9300, 24600, 28300, 29600]) {
          pose(ms)
          const { walk, beg } = sample(ms, takes.treat).dog
          const stride = Math.sin(2 * Math.PI * walk)
          expect(point('mouth').distanceTo(point('head'))).toBeCloseTo(Math.hypot(0.031, 0.186) * head, 6)
          for (const side of ['L', 'R']) {
            const step = side === 'R' ? stride : -stride
            for (const front of [true, false]) {
              const upper = point((front ? 'front' : 'hind') + side)
              const lower = point((front ? 'carpal' : 'hock') + side)
              const paw = (front ? 'frontPaw' : 'hindPaw') + side
              const length = (front ? 0.076 : 0.074) * legs
              expect(upper.distanceTo(lower)).toBeCloseTo(length, 6)
              expect(lower.distanceTo(point(paw))).toBeCloseTo(length, 6)
              const sole = new Box3().setFromObject(node(paw), true).min.y
              const lifted = front ? beg > 0 || step > 0 : step < 0
              if (lifted) expect(sole).toBeGreaterThan(0.001)
              else expect(sole).toBeCloseTo(0, 6)
            }
          }
        }
        pose(0)
        expect(point('mouth')).toEqual(rest)
      }
    }
  }
})
