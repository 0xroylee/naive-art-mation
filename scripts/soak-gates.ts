export const mib = 1048576
export type Scene = 'chomp' | 'studio' | 'flock'

export function timing(intervals: number[], elapsedMs: number) {
  const sorted = intervals.toSorted((a, b) => a - b)
  const frames = sorted.length
  const percentile = (p: number) => sorted[Math.ceil(frames * p) - 1] ?? null
  return {
    frames,
    fps: (frames * 1000) / elapsedMs,
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    over25ms: sorted.filter((ms) => ms > 25).length,
  }
}

type Memory = { heap: number; buffers: number; nodes: number }
type Resources = { geometries: number; textures: number; programs: number | null; contextLost: boolean }
type Progress = { wins: number; taps: number; replays: number; flockArrivals: number }

export function retention(before: Memory, after: Memory) {
  const failures = []
  if (after.heap - before.heap > mib) failures.push('retained heap')
  if (after.buffers - before.buffers > mib) failures.push('retained backing storage')
  if (after.nodes - before.nodes > 50) failures.push('retained DOM')
  return failures
}

export function resourceFailures(before: Resources, after: Resources, idle = false) {
  const failures = []
  if (after.contextLost || before.contextLost) failures.push('WebGL context lost or replaced')
  if (
    after.geometries > before.geometries ||
    after.textures > before.textures ||
    after.programs !== before.programs ||
    (idle && (after.geometries !== before.geometries || after.textures !== before.textures))
  )
    failures.push('WebGL resources')
  return failures
}

export type Sample = Resources &
  Progress & {
    elapsedMs: number
    frames: number
    poseChanges: number
    maxCalls: number
  }

export function playback(
  scene: Scene,
  initial: Resources & Progress,
  samples: Sample[],
  total: ReturnType<typeof timing>,
) {
  const failures = new Map<string, number>()
  let lowest10sFps = Infinity
  let lastWin = 0,
    lastArrival = 0
  function fail(reason: string, index: number) {
    if (!failures.has(reason)) failures.set(reason, index)
  }
  samples.forEach((row, i) => {
    const previous = samples[i - 1] ?? initial
    for (const reason of resourceFailures(initial, row)) fail(reason, i)
    if (!row.frames) fail('no rendered frames', i)
    if (!row.poseChanges) fail('frozen pose', i)
    if (scene === 'flock') {
      if (row.maxCalls > 130) fail('flock draw calls', i)
      if (row.flockArrivals > previous.flockArrivals) lastArrival = row.elapsedMs
      // A 30.67-second film, plus one window for sampling across the wrap.
      if (row.elapsedMs - lastArrival > 36000) fail('flock cue stalled', i)
    }
    if (scene === 'studio' && row.replays === previous.replays) fail('replay stalled', i)
    if (scene === 'chomp') {
      if (row.taps === previous.taps) fail('dodge stalled', i)
      if (row.wins > previous.wins) lastWin = row.elapsedMs
      if (row.elapsedMs - lastWin > 21000) fail('round stalled', i)
    }
    if (i) {
      const duration = row.elapsedMs - (samples[i - 2]?.elapsedMs ?? 0)
      const fps = ((samples[i - 1].frames + row.frames) * 1000) / duration
      lowest10sFps = Math.min(lowest10sFps, fps)
      if (fps < 55) fail('sustained slowdown', i)
    }
  })
  if (scene === 'flock' && !lastArrival) fail('flock cue stalled', samples.length - 1)
  if (total.fps < 55 || total.p95 === null || total.p95 > 20 || total.over25ms > total.frames * 0.01)
    fail('frame pacing', samples.length - 1)
  return { lowest10sFps, failures }
}
