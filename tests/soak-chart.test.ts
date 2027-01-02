import { expect, test } from 'bun:test'
import { playbackChart } from '../scripts/soak-chart.ts'
import { mib } from '../scripts/soak-gates.ts'

const run = { workloadSeconds: 10 }
const warm = { warmupSeconds: 31, taskSeconds: 2 }
const first = {
  elapsedMs: 5000,
  frames: 300,
  fps: 60,
  p95: 16.7,
  over25ms: 0,
  taskSeconds: 2.3,
  heap: 7 * mib,
  buffers: 24 * mib,
  maxCalls: 45,
}
const second = { ...first, elapsedMs: 10000, frames: 250, fps: 50, taskSeconds: 2.8 }
const end = { summary: { elapsedMs: 10000, frames: 550 } }

function log(...rows: object[]) {
  return [run, warm, ...rows].map((row) => JSON.stringify(row)).join('\n')
}

test('a missing window or interrupted playback cannot produce a finished curve', () => {
  expect(() => playbackChart(log(first, second))).toThrow('complete playback')
  expect(() => playbackChart(log(second, end))).toThrow('complete playback')
})

test('the playback timeline includes warm-up but per-frame work excludes earlier windows', () => {
  const { csv, svg } = playbackChart(log(first, second, end))
  const [header, ...rows] = csv
    .trim()
    .split('\n')
    .map((line) => line.split(','))
  const column = (name: string) => rows.map((row) => Number(row[header.indexOf(name)]))
  expect(column('playback_s')).toEqual([36, 41])
  expect(column('task_ms_per_frame')).toEqual([1, 2])
  expect(svg).toContain('50.00–60.00 FPS')
})
