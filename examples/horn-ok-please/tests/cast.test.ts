import { afterAll, beforeAll, expect, test } from 'bun:test'
import { Box3, Vector3, type Mesh, type Object3D } from 'three'
import { loadRiders, type Change } from '../src/cast/riders'

let cast: Awaited<ReturnType<typeof loadRiders>>
let crowd: typeof cast

beforeAll(async () => {
  // Exercise Studio's real GLTFLoader against the art build, with no server.
  const original = globalThis.fetch
  const base = process.env.BASE_URL
  const progress = globalThis.ProgressEvent
  try {
    process.env.BASE_URL = 'http://cast.test/'
    globalThis.ProgressEvent ??= class extends Event {} as typeof ProgressEvent
    globalThis.fetch = (async (request: Request) => {
      const { pathname } = new URL(request.url)
      return new Response(await Bun.file(import.meta.dir + '/../public' + pathname).arrayBuffer())
    }) as typeof fetch
    cast = await loadRiders(true)
    crowd = await loadRiders()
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

test('a full band keeps all 24 pairs of shoes on the deck and overflow adds no seat', () => {
  for (const matra of [0, 0.5, 1]) {
    cast.seek({ ms: matra * 300, matra, riders: 32 })
    const bodies = visible()
    expect(bodies.length).toBe(24)
    const boxes = bodies.map(bounds)
    for (const [i, box] of boxes.entries()) {
      expect(box.min.x).toBeGreaterThan(-1.4)
      expect(box.max.x).toBeLessThan(1.4)
      expect(box.min.z).toBeGreaterThan(0.76)
      expect(box.max.z).toBeLessThan(3.85)
      expect(box.min.y).toBeCloseTo(2.31, 4)
      for (const foot of ['treadL', 'treadR']) {
        expect(bounds(bodies[i].getObjectByName(foot)!).min.y).toBeCloseTo(2.31, 4)
      }
      expect(boxes.slice(0, i).some((other) => box.intersectsBox(other))).toBe(false)
    }
  }
})

test('the clappers and drum move only with their players aboard and disappear below their levels', () => {
  for (const [name, threshold] of [
    ['khartal', 3],
    ['dholak', 8],
  ] as const) {
    function player(matra: number, riders: number) {
      cast.seek({ ms: matra * 300, matra, riders })
      return visible().find((m) => m.getObjectByName(name))
    }
    function handOffset(beat: number) {
      const actor = player(beat, threshold)!
      return actor
        .getObjectByName('torso')!
        .worldToLocal(actor.getObjectByName('gripL')!.getWorldPosition(new Vector3()))
    }
    expect(handOffset(0.5).distanceTo(handOffset(0))).toBeGreaterThan(0.03)
    expect(player(1, threshold - 1)).toBeUndefined()
  }
})

test('seeking back through a missed horn restores the interrupted leap and both falling puppets', () => {
  const position = { x: -2.5, y: 0, z: -1 }
  const jump: Change = { ms: 0, before: 1, after: 2, lane: 'left', durationMs: 300, position }
  const miss: Change = { ...jump, ms: 150, before: 2, after: 0, lane: 'horn' }
  cast.seek({ ms: -10, matra: -1 / 30, riders: 1, waiting: [{ index: 1, lane: 'left', position }] })
  expect(visible().some((body) => body.position.x === position.x)).toBe(true)
  cast.seek({ ms: 300, matra: 1, riders: 2, changes: [jump] })
  expect(visible().every((body) => body.position.y === 2.31)).toBe(true)
  function frame(ms: number) {
    cast.seek({ ms, matra: ms / 300, riders: ms < 150 ? 2 : 0, changes: [jump, miss] })
    return visible().map((body) => body.position.toArray())
  }
  expect(frame(149).some(([, y]) => y > 2.31)).toBe(true)
  const falling = frame(375)
  expect(falling.length).toBe(2)
  expect(falling.some(([x]) => x < -1.4)).toBe(true)
  expect(falling.some(([x]) => x > 1.4)).toBe(true)
  expect(frame(750)).toEqual([])
  expect(frame(375)).toEqual(falling)
  expect(frame(0)).toContainEqual([-2.5, 0, -1])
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

test('standing beside a full roof preserves all visible geometry in the batch', () => {
  const frame = {
    ms: 600,
    matra: 2,
    riders: 24,
    waiting: [{ index: 24, lane: 'left' as const, position: { x: -5, y: 0, z: -8 } }],
  }
  cast.seek(frame)
  crowd.seek(frame)
  // Standalone Bun installs may load separate Three prototypes. Vite dedupes them.
  if (crowd.counts.ordinary) expect(crowd.counts.ordinary).toBe(25)
  else expect(crowd.counts).toEqual({ roof: 24, waiting: 1, ordinary: 0 })
  expect(vertices(crowd.group)).toBe(vertices(cast.group))
})
