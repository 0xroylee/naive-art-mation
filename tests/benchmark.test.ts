import { test, expect } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { report as benchmarkReport } from '../scripts/bench/report.ts'
import { phoneReport } from '../scripts/bench/phone-report.ts'
import { requireTime, supervise } from '../scripts/bench/budget.ts'
import {
  capacity,
  missedWindow,
  missingLodReuse,
  regressions,
  summarize,
  type Sample,
} from '../scripts/bench/metrics.ts'

const idle = { heap: 1000, buffers: 2000, nodes: 6, geometries: 1, textures: 1, programs: 1 }
function windowSample(fps: number): Sample {
  return {
    ...idle,
    intervals: Array(fps * 5).fill(1000 / fps),
    ms: 5000,
    poses: fps * 5,
    calls: fps * 5 * 4,
    maxCalls: 4,
    triangles: 1000 * fps * 5,
    shadowTriangles: 0,
    poseMs: 10,
    ikMs: 2,
  }
}

test('a slower renderer can legitimately refresh every distant pose and still miss the FPS budget', () => {
  const slow = windowSample(12)
  expect(missingLodReuse(slow, 15)).toBe(false)
  expect(summarize([slow, slow], idle, idle, 128).pacing).toBe(false)
  const fast = windowSample(60)
  expect(missingLodReuse(fast, 15)).toBe(true)
  expect(missingLodReuse({ ...fast, heldPoses: 225 }, 15)).toBe(false)
})

test('shadow submissions stay separate from visible geometry when rebuilding a crowd report', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shadow-report-'))
  try {
    const samples = [windowSample(60), windowSample(30)].map((s) => ({
      ...s,
      triangles: s.triangles * 2,
      shadowTriangles: s.triangles,
    }))
    const result = {
      ...summarize(samples, idle, idle, 128),
      base: idle,
      end: idle,
      device: { width: 780, height: 1688 },
    }
    const rows = [{ config: { count: 8, shadows: true } }, { result }]
    writeFileSync(join(dir, 'crowd.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n'))
    benchmarkReport(dir)
    const output = readFileSync(join(dir, 'report.md'), 'utf8')
    expect(output).toContain('780 × 1688')
    expect(output).toContain('1000.00 | 1000.00')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('two slow windows fail even if the entire 30 minute run averages above 59 FPS', () => {
  const rows = Array.from({ length: 358 }, () => windowSample(60))
  rows.push(windowSample(40), windowSample(42))
  const result = summarize(rows, idle, idle, 128)
  expect(result.fps).toBeGreaterThan(59)
  expect(result.lowest10sFps).toBe(41)
  expect(result.pacing).toBe(false)
})

test('the capacity search only cuts off irrecoverable ten-second misses', () => {
  const slow = windowSample(50)
  const normal = windowSample(60)
  expect(missedWindow([slow])).toBe(false)
  expect(missedWindow([slow, normal])).toBe(false)
  expect(missedWindow([normal, slow, windowSample(49)])).toBe(true)
  const long = [normal, slow, windowSample(49), ...Array(357).fill(normal)]
  expect(summarize(long, idle, idle, 128).pacing).toBe(false)
  // Even a spike in the slow-frame fraction may wash out later.
  const jitter = windowSample(60)
  jitter.intervals.fill(30, 0, 15)
  expect(missedWindow([jitter, normal])).toBe(false)
  expect(summarize([jitter, ...Array(35).fill(normal)], idle, idle, 128).pacing).toBe(true)
  expect(missedWindow([{ ...normal, ms: 5900 }, normal])).toBe(false)
  expect(missedWindow([{ ...normal, ms: 6000 }, normal])).toBe(true)
})

test('a scene still submitting draws cannot hide stalled animation, leaked buffers or a transient resource spike', () => {
  const frozen = { ...windowSample(60), poses: 0, geometries: 5 }
  const result = summarize([frozen, windowSample(60)], idle, { ...idle, buffers: 2 * 1048576 }, 128)
  expect(result.pacing).toBe(true)
  expect(result.failures).toContain('retained backing storage')
  expect(result.failures).toContain('frozen or empty scene')
  expect(result.failures).toContain('WebGL resource growth')
})

test('the shared budget rejects combined warm-ups and a partially fitting final load', () => {
  expect(() => requireTime(370, 900)).not.toThrow()
  expect(() => requireTime(2 * (445 + 5), 900)).toThrow('15-minute')
  expect(() => requireTime(185, 175)).toThrow('15-minute')
})
test('a blocked child cannot hold the benchmark open after the total deadline', async () => {
  expect(await supervise('-e', ['process.exit(7)'], 2500)).toBe(7)
  expect(await supervise('-e', ['while(true) Bun.sleepSync(1000)'], 200)).toBe(124)
})
test('the capacity probe bounds its work, never retries a count or labels a short result confirmed', async () => {
  const counts = new Set<number>()
  const result = await capacity(8192, async (n) => {
    expect(counts.has(n)).toBe(false)
    counts.add(n)
    return n <= 3840
  })
  expect(counts.size).toBeLessThan(30)
  expect(result).toEqual({ count: 3840, capped: false, confirmed: false })
  expect(await capacity(13, async () => true)).toEqual({ count: 13, capped: true, confirmed: false })
  expect((await capacity(512, async () => false)).count).toBe(0)
  expect((await capacity(8, async (n) => n <= 3)).count).toBe(3)
})

test('paired comparison tolerates a single timing outlier and flags a repeated same-path slowdown', () => {
  const reference = { taskMsPerFrame: 1, meanCalls: 4, end: idle }
  const pair = (taskMsPerFrame: number) => ({ reference, candidate: { ...reference, taskMsPerFrame } })
  expect(regressions([pair(10), pair(1.01), pair(0.97)])).toEqual([])
  expect(regressions([pair(0.9), pair(1.25), pair(1.35)])).toEqual(['browser task time'])
  const larger = { ...reference, meanCalls: 5, end: { ...idle, heap: 5 * 1048576, buffers: 5 * 1048576 } }
  expect(regressions([{ reference, candidate: larger }])).toEqual([
    'draw calls',
    'JS heap',
    'backing storage',
  ])
})

const phoneSample = (event: string, at: number, ms = 0) => ({
  event,
  at,
  intervals: ms ? Array(60000 / ms).fill(ms) : [],
  poses: ms ? 60000 / ms : 0,
  maxCalls: 2,
  contextLost: false,
})

test('a phone export excludes pauses, identifies frozen playback and rejects duplicate callbacks', () => {
  const data = {
    schema: 1,
    device: 'emulated',
    browser: 'test',
    dpr: 2,
    config: { mode: 'crowd', path: 'ordinary', count: 2 },
    build: { archive: 'a'.repeat(64), consumer: 'b'.repeat(64), three: 'test' },
    samples: [
      phoneSample('start', 0),
      phoneSample('paused', 60000, 20),
      phoneSample('resumed', 76000),
      phoneSample('sample', 136000, 25),
      phoneSample('export', 136001),
    ],
  }
  const report = phoneReport(data)
  expect(report.source).toBe('emulated')
  expect(report.activeMs).toBe(120000)
  expect(report.firstMinuteFps).toBe(50)
  expect(report.lastMinuteFps).toBe(40)
  expect(report.stalled).toBe(false)
  expect(report.heapEstimateBytes).toBeNull()
  data.samples[3].poses = 0
  expect(phoneReport(data).stalled).toBe(true)
  data.samples[3].intervals[1] = 0
  expect(() => phoneReport(data)).toThrow('Duplicate')
})
