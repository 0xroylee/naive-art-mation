/** Sculta coordinates in millimetres, Z up. Radii are half-extents. */
export type Profile = readonly [z: number, x: number, y: number, rx: number, ry: number]
type Point = readonly [number, number, number]

function scalar(value: number, positive = false) {
  if (!Number.isFinite(value) || Math.abs(value) > 10000 || (positive && value <= 0)) {
    throw new RangeError('Expected a finite dimension within 10 metres and positive sizes')
  }
  return value
}

function tuple(values: readonly number[], size: number, positive = false) {
  if (!Array.isArray(values) || values.length !== size) throw new TypeError(`Expected ${size} coordinates`)
  return `(${Array.from(values, (v) => scalar(v, positive)).join(',')})`
}

function count(points: readonly unknown[], min: number) {
  if (!Array.isArray(points) || points.length < min || points.length > 128) {
    throw new RangeError(`Expected ${min} to 128 points`)
  }
}

/** Closed loft through ascending elliptical sections. */
export function blank(profiles: readonly Profile[]) {
  count(profiles, 2)
  const rings = Array.from(profiles, ([z, x, y, rx, ry], i) => {
    if (i && z <= profiles[i - 1][0]) throw new RangeError('Sections must rise in Z')
    return `(${scalar(z)},[(${scalar(x)}+${scalar(rx, true)}*cos(2*pi*i/24),${scalar(y)}+${scalar(ry, true)}*sin(2*pi*i/24)) for i in range(24)])`
  })
  return `loft([${rings.join(',')}])`
}

export function pebble(center: Point, radii: Point) {
  return `sphere(1,segs=18,rings=12) | scale${tuple(radii, 3, true)} | move${tuple(center, 3)}`
}

/** Raise a closed XY outline along +Z without repeating the first vertex. */
export function relief(outline: readonly (readonly [number, number])[], depth: number) {
  count(outline, 3)
  const loop = `[${Array.from(outline, (p) => tuple(p, 2)).join(',')}]`
  return `loft([(0,${loop}),(${scalar(depth, true)},${loop})])`
}

export function tube(path: readonly Point[], radius: number) {
  count(path, 2)
  return `tube([${Array.from(path, (p) => tuple(p, 3)).join(',')}],r=${scalar(radius, true)})`
}

type Request = {
  id: number
  source: string
  resolve: (bytes: Uint8Array) => void
  reject: (reason: unknown) => void
}

/** Compile trusted bundled Sculta only. Keep one active job and coalesce edits while it runs. */
export function createCarver(workerFactory: () => Worker, wasmUrl: string, timeoutMs = 15000) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2147483647)
    throw new RangeError('Invalid compilation timeout')
  let worker: Worker | undefined
  let latest: Request | undefined
  let sequence = 0
  let running = 0
  let timer: ReturnType<typeof setTimeout>
  let disposed = false

  function stop() {
    clearTimeout(timer)
    worker?.terminate()
    worker = undefined
    running = 0
  }

  function fail(error: unknown) {
    if (latest?.id === running) {
      latest.reject(error)
      latest = undefined
    }
    stop()
    start()
  }

  function connect() {
    const instance = workerFactory()
    instance.addEventListener('message', ({ data }) => {
      if (worker !== instance || data?.id !== running) return
      clearTimeout(timer)
      running = 0
      if (latest && latest.id === data.id) {
        if (data.bytes instanceof Uint8Array && data.bytes.length) latest.resolve(data.bytes)
        else latest.reject(new Error(data.error || 'Invalid compiler response'))
        latest = undefined
      }
      start()
    })
    instance.addEventListener('error', (event) => {
      if (worker === instance) fail(new Error(event.message || 'Carving worker failed'))
    })
    instance.addEventListener('messageerror', () => {
      if (worker === instance) fail(new Error('Unreadable compiler response'))
    })
    return instance
  }

  function start() {
    if (!latest || running) return
    const { id, source } = latest
    running = id
    try {
      worker ??= connect()
      timer = setTimeout(() => fail(new DOMException('Carving timed out', 'TimeoutError')), timeoutMs)
      worker.postMessage({ id, source, wasmUrl }, [])
    } catch (error) {
      fail(error)
    }
  }

  return {
    carve(source: string): Promise<Uint8Array> {
      return new Promise((resolve, reject) => {
        if (disposed) throw new DOMException('Carver disposed', 'AbortError')
        latest?.reject(new DOMException('Edit superseded', 'AbortError'))
        latest = undefined
        if (typeof source !== 'string' || source.length > 262144 || !source.trim())
          throw new RangeError('Expected 1–262144 characters of Sculta source')
        latest = { id: ++sequence, source, resolve, reject }
        start()
      })
    },
    dispose() {
      disposed = true
      latest?.reject(new DOMException('Carver disposed', 'AbortError'))
      latest = undefined
      stop()
    },
  }
}
