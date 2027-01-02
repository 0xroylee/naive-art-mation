import { expect, test } from 'bun:test'
import { mib, playback, retention, timing, type Sample } from '../scripts/soak-gates.ts'

const initial = {
  geometries: 3,
  textures: 2,
  programs: 1,
  contextLost: false,
  wins: 0,
  taps: 0,
  replays: 0,
  flockArrivals: 0,
}

function run() {
  return Array.from(
    { length: 12 },
    (_, i): Sample => ({
      ...initial,
      elapsedMs: 5000 * (i + 1),
      frames: 300,
      poseChanges: 42,
      replays: i + 1,
      maxCalls: 12,
      taps: 3 * (i + 1),
      wins: Math.floor((i + 1) / 3),
      flockArrivals: Math.floor((i + 1) / 6),
    }),
  )
}
const smooth = timing(Array(3600).fill(1000 / 60), 60000)

test('a late ten-second slowdown fails even when overall FPS, p95 and slow-frame share pass', () => {
  const samples = run()
  for (const sample of samples.slice(-2)) sample.frames = 250
  const total = timing([...Array(3000).fill(1000 / 60), ...Array(500).fill(20)], 60000)
  const result = playback('studio', initial, samples, total)
  expect(total.fps).toBeGreaterThan(55)
  expect(result.lowest10sFps).toBe(50)
  expect([...result.failures]).toEqual([['sustained slowdown', 11]])
})

test('identical rendered poses fail at the first frozen window even as Replay continues', () => {
  const samples = run()
  samples[4].poseChanges = samples[5].poseChanges = 0
  expect([...playback('studio', initial, samples, smooth).failures]).toEqual([['frozen pose', 4]])
})

test('one early success cannot hide stalled rounds or missing flock arrivals later', () => {
  const samples = run()
  expect(playback('chomp', initial, samples, smooth).failures.size).toBe(0)
  expect(playback('flock', initial, samples, smooth).failures.size).toBe(0)
  for (const sample of samples) sample.wins = sample.flockArrivals = 1
  expect([...playback('chomp', initial, samples, smooth).failures.keys()]).toEqual(['round stalled'])
  expect([...playback('flock', initial, samples, smooth).failures.keys()]).toEqual(['flock cue stalled'])
})

test('a restored WebGL context and temporary resource growth still preserve the first bad samples', () => {
  const samples = run()
  samples[1].contextLost = true
  samples[8].textures++
  expect([...playback('studio', initial, samples, smooth).failures]).toEqual([
    ['WebGL context lost or replaced', 1],
    ['WebGL resources', 8],
  ])
})

test('collected heap and backing storage retention fail independently of stable DOM', () => {
  const before = { heap: 5 * mib, buffers: 20 * mib, nodes: 20 }
  expect(retention(before, { ...before, heap: 6 * mib, buffers: 21 * mib })).toEqual([])
  expect(retention(before, { ...before, heap: 6 * mib + 1 })).toEqual(['retained heap'])
  expect(retention(before, { ...before, buffers: 21 * mib + 1 })).toEqual(['retained backing storage'])
})
