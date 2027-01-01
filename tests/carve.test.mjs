import { fileURLToPath } from 'node:url'
import { expect, test } from 'bun:test'
import { blank, createCarver, pebble, relief, tube } from '../packages/puppet/src/carve.ts'

const sdk = fileURLToPath(new URL('../packages/puppet/', import.meta.url))
const { exportMesh } = await import(Bun.resolveSync('sculta-3d', sdk))

test('bounded helpers lower to strict Sculta and worker matches build-time GLB after an error', async () => {
  const source = `units("mm")
crown = ${blank([
    [0, 0, 0, 50, 42],
    [30, 0, 3, 40, 30],
  ])}
pin = ${pebble([0, 0, 31], [6, 5, 4])}
trim = ${tube(
    [
      [-20, 0, 0],
      [0, 1, 2],
      [20, 0, 0],
    ],
    2,
  )}
badge = ${relief(
    [
      [0, 0],
      [9, 0],
      [6, 8],
      [0, 10],
    ],
    2,
  )}`
  const reference = await exportMesh(source, 'glb', { scene: true, strict: true })
  const wasm = await Bun.file(Bun.resolveSync('sculta-3d/sculta.wasm', sdk)).bytes()
  const carver = createCarver(
    () => new Worker(new URL('../packages/puppet/src/carve-worker.ts', import.meta.url)),
    'data:application/wasm;base64,' + Buffer.from(wasm).toString('base64'),
  )
  try {
    await expect(carver.carve('bad = loft(')).rejects.toThrow()
    expect(await carver.carve(source)).toEqual(reference)
    expect(await carver.carve(source)).toEqual(reference)
  } finally {
    carver.dispose()
  }
})

test('invalid parameters fail before compilation', () => {
  expect(() =>
    blank([
      [1, 0, 0, 1, 1],
      [0, 0, 0, 1, 1],
    ]),
  ).toThrow()
  expect(() => pebble([1, 2, 3], [1, 0, 1])).toThrow()
  expect(() =>
    relief(
      [
        [0, 0],
        [2, 3],
        [4, 5],
      ],
      Infinity,
    ),
  ).toThrow()
  expect(() =>
    tube(
      [
        [1, 2, 3],
        [1, 2, '3)'],
      ],
      1,
    ),
  ).toThrow()
  expect(() =>
    tube(
      Array.from({ length: 1000 }, () => [1, 2, 3]),
      1,
    ),
  ).toThrow()
})

function harness(timeout) {
  const workers = []
  const stopped = Promise.withResolvers()
  const carver = createCarver(
    () => {
      const worker = {
        addEventListener(name, listener) {
          this[name] = listener
        },
        postMessage(request) {
          this.request = request
        },
        terminate() {
          this.terminated = true
          stopped.resolve()
        },
        reply() {
          this.message?.({ data: { id: this.request.id, bytes: new Uint8Array([1]) } })
        },
      }
      workers.push(worker)
      return worker
    },
    'model.wasm',
    timeout,
  )
  return { carver, workers, stopped: stopped.promise }
}

test('lazy startup, latest edit wins, dispose aborts and prevents reuse', async () => {
  const { carver, workers } = harness()
  await expect(carver.carve('  ')).rejects.toThrow()
  expect(workers).toHaveLength(0)
  const first = carver.carve('first')
  const skipped = carver.carve('skipped')
  const last = carver.carve('last')
  await expect(skipped).rejects.toMatchObject({ name: 'AbortError' })
  expect(workers[0].request.source).toBe('first')
  await expect(first).rejects.toMatchObject({ name: 'AbortError' })
  workers[0].reply()
  expect(workers.at(-1).request.source).toBe('last')
  workers.at(-1).reply()
  expect(await last).toEqual(new Uint8Array([1]))
  const pending = carver.carve('another')
  carver.dispose()
  expect(workers.at(-1).terminated).toBe(true)
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  await expect(carver.carve('late')).rejects.toMatchObject({ name: 'AbortError' })
})

test('timeout terminates the compiler and retry creates a fresh worker', async () => {
  const { carver, workers } = harness(20)
  await expect(carver.carve('slow')).rejects.toMatchObject({ name: 'TimeoutError' })
  expect(workers[0].terminated).toBe(true)
  const retry = carver.carve('retry')
  workers[0].error({ message: 'stale worker failure' })
  workers[0].reply()
  workers[1].reply()
  await retry
  carver.dispose()
})

test('a hung superseded edit cannot strand the latest request', async () => {
  const { carver, workers, stopped } = harness(20)
  const old = carver.carve('hung')
  const latest = carver.carve('current')
  await expect(old).rejects.toMatchObject({ name: 'AbortError' })
  await stopped
  expect(workers[0].terminated).toBe(true)
  expect(workers[1].request.source).toBe('current')
  workers[1].reply()
  await latest
  carver.dispose()
})
