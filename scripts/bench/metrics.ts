import { retention, timing, mib as MiB } from '../soak-gates.ts'
export type Memory = { heap: number; buffers: number; nodes: number }
export type Resources = { geometries: number; textures: number; programs: number }
export type Sample = Memory &
  Resources & {
    intervals: number[]
    ms: number
    poses: number
    heldPoses?: number
    calls: number
    maxCalls: number
    triangles: number
    shadowTriangles: number
    poseMs: number
    ikMs: number
  }

export function retained(base: Memory & Resources, end: Memory & Resources) {
  const issues = retention(base, end)
  for (const key of ['geometries', 'textures', 'programs'] as const)
    if (end[key] > base[key]) issues.push('extra ' + key)
  return issues
}

// On a slow renderer every frame may cross an LOD update boundary. Only
// demand reuse if more frames arrived than there could be distinct ticks.
export function missingLodReuse(window: Pick<Sample, 'intervals' | 'heldPoses'>, fps: number) {
  const elapsed = window.intervals.reduce((total, dt) => total + dt, 0)
  return !window.heldPoses && window.intervals.length > Math.ceil((elapsed * fps) / 1000) + 1
}

const minimumFPS = 55
function pairFPS(a: Sample, b: Sample) {
  return ((a.intervals.length + b.intervals.length) * 1000) / (a.ms + b.ms)
}

// A failed pair stays in the final minimum even if every later frame is fast.
// A running average, percentile or slow-frame fraction can still recover.
export function missedWindow(samples: Sample[]) {
  const a = samples.at(-2),
    b = samples.at(-1)
  return !!a && !!b && pairFPS(a, b) < minimumFPS
}

export function summarize(
  samples: Sample[],
  base: Memory & Resources,
  end: Memory & Resources,
  ceilingMiB: number,
) {
  const sum = (fn: (s: Sample) => number) => samples.reduce((acc, s) => acc + fn(s), 0)
  const stats = timing(
    samples.flatMap((s) => s.intervals),
    sum((s) => s.ms),
  )
  let low = Infinity
  for (let i = 1; i < samples.length; i++) {
    low = Math.min(low, pairFPS(samples[i - 1], samples[i]))
  }
  const failures = retained(base, end)
  if (samples.some((s) => s.poses <= 0 || !s.intervals.length || !s.triangles))
    failures.push('frozen or empty scene')
  if (
    samples.some(
      (s) => s.geometries > base.geometries || s.textures > base.textures || s.programs > base.programs,
    )
  )
    failures.push('WebGL resource growth')
  if (Math.max(base.heap + base.buffers, end.heap + end.buffers) > ceilingMiB * MiB)
    failures.push('memory ceiling')
  const pacing =
    stats.fps >= minimumFPS &&
    low >= minimumFPS &&
    stats.p95 !== null &&
    stats.p95 <= 20 &&
    stats.over25ms <= stats.frames * 0.01
  return {
    ...stats,
    lowest10sFps: low === Infinity ? null : low,
    meanCalls: sum((s) => s.calls) / stats.frames,
    maxCalls: Math.max(...samples.map((s) => s.maxCalls)),
    triangles: sum((s) => s.triangles) / stats.frames,
    shadowTriangles: sum((s) => s.shadowTriangles) / stats.frames,
    heldPoses: sum((s) => s.heldPoses ?? 0),
    poseMs: sum((s) => s.poseMs) / stats.frames,
    ikMs: sum((s) => s.ikMs) / stats.frames,
    peakSampledHeap: Math.max(...samples.map((s) => s.heap)),
    heapDelta: end.heap - base.heap,
    bufferDelta: end.buffers - base.buffers,
    failures,
    pacing,
  }
}

export type Path = 'ordinary' | 'batch'

// Each count runs once. Bound the search even when every probe fails.
export async function capacity(max: number, probe: (count: number) => Promise<boolean>) {
  let pass = 0,
    fail = max + 1
  for (let n = 1; ; n = Math.min(max, n === 1 ? 8 : n * 2)) {
    if (!(await probe(n))) {
      fail = n
      break
    }
    pass = n
    if (n === max) break
  }
  while (fail - pass > 1) {
    const n = Math.floor((pass + fail) / 2)
    if (await probe(n)) pass = n
    else fail = n
  }
  return { count: pass, capped: pass === max, confirmed: false }
}

type Work = { taskMsPerFrame: number; meanCalls: number; end: Pick<Memory, 'heap' | 'buffers'> }
export type Pair = { reference: Work; candidate: Work }

// Compare the same scene and submission path across SDK archives. Both an
// absolute floor and a relative margin keep tiny timing differences out.
export function regressions(pairs: Pair[]) {
  if (!pairs.length) return []
  const failed: string[] = []
  function slower(metric: (row: Work) => number, floor: number, margin: number) {
    const differences = pairs
      .map(
        ({ reference, candidate }) =>
          metric(candidate) - metric(reference) - Math.max(floor, metric(reference) * margin),
      )
      .toSorted((a, b) => a - b)
    return differences[Math.floor((differences.length - 1) / 2)] > 0
  }
  if (slower((r) => r.taskMsPerFrame, 0.2, 0.2)) failed.push('browser task time')
  if (slower((r) => r.meanCalls, 0.5, 0)) failed.push('draw calls')
  if (slower((r) => r.end.heap, MiB, 0.1)) failed.push('JS heap')
  if (slower((r) => r.end.buffers, MiB, 0.1)) failed.push('backing storage')
  return failed
}
