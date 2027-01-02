import { variants } from '../art/packed'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { Box3, Vector3, type Mesh, type Object3D } from 'three'
import { exportMesh } from 'sculta-3d'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadPart } from '../../studio/src/character'
import { loadModels } from '../src/world/bus'
import { loadRiders, type Change } from '../src/cast/riders'
import { articulated } from '../src/cast/seats'

let cast: Awaited<ReturnType<typeof loadRiders>>
let crowd: typeof cast
let world: Awaited<ReturnType<typeof loadModels>>

beforeAll(async () => {
  // Bun lacks Vite's raw imports and browser workers. Feed the same trusted
  // sources to Sculta in memory. Browser replay tests the actual worker.
  const art: Record<string, string> = {
    '../art/world/packed.sculta': await Bun.file(import.meta.dir + '/../art/world/packed.sculta').text(),
  }
  variants(art)
  const cache = new Map<string, Promise<Uint8Array>>()
  async function compile(id: string) {
    let bytes = cache.get(id)
    if (!bytes) {
      const folder = id.includes('/') ? '../art' : '../../studio/art'
      const source = Bun.file(import.meta.dir + '/' + folder + '/' + id + '.sculta')
      bytes = Promise.resolve(art['../art/' + id + '.sculta'] ?? source.text()).then((script) =>
        exportMesh(script, 'glb', { scene: true, strict: true }),
      )
      cache.set(id, bytes)
    }
    return (await bytes).slice().buffer
  }
  const original = globalThis.fetch
  const base = process.env.BASE_URL
  const progress = globalThis.ProgressEvent
  try {
    process.env.BASE_URL = 'http://cast.test/'
    globalThis.ProgressEvent ??= class extends Event {
      readonly lengthComputable = false
      readonly loaded = 0
      readonly total = 0
    }
    globalThis.fetch = (async (request: Request) => {
      const { pathname } = new URL(request.url)
      return new Response(await compile(pathname.slice('/models/'.length, -4)))
    }) as typeof fetch
    cast = await loadRiders(loadPart, true)
    crowd = await loadRiders(loadPart)
    const loader = new GLTFLoader()
    world = await loadModels(async (id) => loader.parseAsync(await compile(id), ''))
    for (const riders of [cast, crowd])
      riders.initUpper([world.models.packed, world.models.bun, world.models.curls] as Mesh[])
  } finally {
    globalThis.fetch = original
    if (base === undefined) delete process.env.BASE_URL
    else process.env.BASE_URL = base
    if (!progress) Reflect.deleteProperty(globalThis, 'ProgressEvent')
  }
})
afterAll(() => {
  cast?.dispose()
  crowd?.dispose()
  world?.disposeTextures()
})

function visible() {
  cast.group.updateMatrixWorld(true)
  return cast.group.children.filter((node) => node.visible)
}

function bounds(model: Object3D) {
  const box = new Box3()
  model.traverseVisible((node) => {
    if ((node as Mesh).isMesh) box.expandByObject(node, true)
  })
  return box
}

test('the cabin sits four abreast and overflow tiers grow beyond the articulated rack', () => {
  for (const total of [48, 96, 320, 48]) {
    cast.seek({ ms: 0, matra: 0, riders: total })
    const seated = visible().filter((n) => n.getObjectByName('torso'))
    const cabin = seated.filter((n) => n.position.y < 2)
    expect(cabin).toHaveLength(24)
    expect(new Set(cabin.map((n) => n.position.x)).size).toBe(4)
    expect(new Set(cabin.map((n) => n.position.z)).size).toBe(6)
    expect(seated.filter((n) => n.position.y === 2.31)).toHaveLength(24)
    expect(cast.counts.roof).toBe(total - 48)
    for (const body of cabin) expect(bounds(body).min.y).toBeCloseTo(0.88, 3)
  }
})
test('cabin glazing stays transparent while the cabin faces the road', () => {
  const glass = world.models.bus.getObjectByName('windows') as Mesh
  expect(glass.material).toMatchObject({ transparent: true, depthWrite: false })
  cast.seek({ ms: 0, matra: 0, riders: 24 })
  for (const body of visible().filter((n) => n.getObjectByName('torso'))) {
    expect(body.getWorldDirection(new Vector3()).z).toBeLessThan(0)
  }
})
test('the two musicians travel on the roof', () => {
  cast.seek({ ms: 0, matra: 0, riders: 26 })
  for (const name of ['khartal', 'dholak']) {
    const musician = visible().find((n) => n.getObjectByName(name))
    expect(musician?.position.y).toBe(2.31)
  }
})
test('an ejection interrupts boarding, scatters two riders and leaves the cabin untouched', () => {
  const position = { x: -2.5, y: 0, z: -1 }
  const jump: Change = { ms: 0, before: 25, after: 26, lane: 'left', durationMs: 510, position }
  const miss: Change = { ...jump, ms: 150, before: 26, after: 24, lane: 'horn', durationMs: 300 }
  function frame(ms: number) {
    cast.seek({ ms, matra: ms / 300, riders: ms < 150 ? 26 : 24, changes: [jump, miss] })
    expect(visible().filter((n) => n.position.y === 0.88)).toHaveLength(24)
    return Array.from(cast.falling.values(), (p) => p.toArray())
  }
  expect(frame(149)).toEqual([])
  const falling = frame(375)
  expect(falling.length).toBe(2)
  expect(falling[0]).not.toEqual(falling[1])
  expect(frame(750)).toEqual([])
  expect(frame(375)).toEqual(falling)
})

function vertices(model: Object3D) {
  let total = 0
  model.traverseVisible((node) => {
    const mesh = node as Mesh
    if (mesh.isMesh)
      total += mesh.geometry.attributes.position.count * ('count' in mesh ? Number(mesh.count) : 1)
  })
  return total
}

test('standing beside a full bus preserves all visible geometry in the batch', () => {
  const frame = {
    ms: 600,
    matra: 2,
    riders: 32,
    waiting: [{ index: 32, lane: 'left' as const, position: { x: -5, y: 0, z: -8 } }],
  }
  cast.seek(frame)
  crowd.seek(frame)
  // Standalone Bun installs may load separate Three prototypes. Vite dedupes them.
  if (crowd.counts.ordinary) expect(crowd.counts.ordinary).toBe(33)
  else expect(crowd.counts).toEqual({ roof: 8, cabin: 24, waiting: 1, ordinary: 0 })
  expect(vertices(crowd.group)).toBe(vertices(cast.group))
})

test('a packed roof keeps every rider and restores upper shadows after the crowd shrinks', () => {
  for (const [riders, shadows] of [
    [96, true],
    [3000, false],
    [96, true],
  ] as const) {
    crowd.seek({ ms: 0, matra: 0, riders })
    const upper = crowd.prepareUpper()
    expect(upper.reduce((total, mesh) => total + mesh.count, 0)).toBe(riders - articulated)
    for (const mesh of upper) {
      expect(mesh.castShadow).toBe(shadows)
      expect(mesh.receiveShadow).toBe(true)
    }
  }
})
