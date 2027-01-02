import assert from 'node:assert/strict'
import { timing } from '../soak-gates.ts'

// Recompute the measurements from the export. Device names are supplied by
// the operator and browser heap estimates are never treated as collected bytes.
function object(input: unknown): asserts input is Record<string, unknown> {
  assert(input && typeof input === 'object' && !Array.isArray(input), 'Expected a phone report object')
}

export function phoneReport(input: unknown) {
  object(input)
  const { schema, build, config, device, samples, browser, dpr } = input
  assert(
    schema === 1 && Array.isArray(samples) && samples.length,
    'Expected phone export schema 1 with samples',
  )
  object(build)
  object(config)
  for (const value of [build.archive, build.consumer])
    assert(typeof value === 'string' && /^[a-f0-9]{64}$/.test(value), 'Missing build identity')
  assert(typeof build.three === 'string' && typeof browser === 'string' && typeof dpr === 'number' && dpr > 0)
  assert(device === null || typeof device === 'string')
  assert(config.mode === 'crowd' || config.mode === 'rig' || config.mode === 'lifecycle')
  assert(config.path === 'ordinary' || config.path === 'batch')
  assert(typeof config.count === 'number' && Number.isSafeInteger(config.count) && config.count > 0)
  const frames: number[] = []
  let lastAt = 0,
    poses = 0,
    peakDraws = 0,
    contextLost = false,
    stalled = false
  const events: string[] = []
  const heap: number[] = []
  const resources = []
  for (const row of samples as unknown[]) {
    object(row)
    const { event, at, intervals, heapEstimateBytes, maxCalls, geometries, textures, programs } = row
    assert(
      typeof event === 'string' && typeof at === 'number' && Number.isFinite(at) && at >= lastAt,
      'Invalid event order',
    )
    assert(
      Array.isArray(intervals) &&
        typeof row.poses === 'number' &&
        Number.isSafeInteger(row.poses) &&
        row.poses >= 0 &&
        row.poses <= intervals.length,
      'Invalid frame sample',
    )
    assert(typeof maxCalls === 'number' && maxCalls >= 0 && Number.isFinite(maxCalls))
    for (const dt of intervals) {
      assert(typeof dt === 'number' && Number.isFinite(dt) && dt > 0, 'Duplicate or invalid frame timestamp')
      frames.push(dt)
    }
    if (intervals.length) {
      if (
        typeof heapEstimateBytes === 'number' &&
        Number.isFinite(heapEstimateBytes) &&
        heapEstimateBytes > 0
      )
        heap.push(heapEstimateBytes)
      resources.push({ geometries, textures, programs })
      if (config.mode !== 'lifecycle' && !row.poses && event === 'sample') stalled = true
    }
    contextLost ||= !!row.contextLost || event === 'context-lost'
    lastAt = at
    if (event !== 'sample') events.push(event)
    poses += row.poses
    peakDraws = Math.max(peakDraws, maxCalls)
  }
  assert(events[0] === 'start' && events.at(-1) === 'export', 'Incomplete export')
  const activeMs = frames.reduce((sum, value) => sum + value, 0)
  assert(activeMs > 0 && activeMs <= 900000, 'No playback or session exceeds 15 minutes')
  function minute(fromStart: boolean) {
    let ms = 0,
      n = 0
    while (ms < 60000 && n < frames.length) {
      ms += frames[fromStart ? n : frames.length - 1 - n]
      n++
    }
    return (n * 1000) / ms
  }
  const compare = activeMs >= 120000
  const stats = timing(frames, activeMs)
  return {
    source: device === 'emulated' ? 'emulated' : 'unverified device label',
    device,
    browser,
    dpr,
    build,
    config,
    activeMs,
    events,
    ...stats,
    firstMinuteFps: compare ? minute(true) : null,
    lastMinuteFps: compare ? minute(false) : null,
    peakDraws,
    poses,
    contextLost,
    stalled: stalled || (config.mode !== 'lifecycle' && !poses),
    firstResources: resources[0],
    lastResources: resources.at(-1),
    heapEstimateBytes: heap.length ? { first: heap[0], last: heap.at(-1) } : null,
    collectedHeapBytes: null,
    processFootprint: null,
    gpuMemory: null,
  }
}
