import assert from 'node:assert/strict'
import test from 'node:test'
import { measureGame, summarizeGame } from '../packages/cli/src/performance.ts'
import type { Recording } from '../packages/cli/src/frame-probe.ts'

function recording(): Recording {
  return {
    frames: [0, 10, 20, 30, 40, 120, 130, 140].map((time, i) => ({
      time,
      wall: time + (i >= 5 ? 5 : 0),
      phase: i === 0 ? 'idle' : i < 5 ? 'playing' : 'result',
      rendered: i === 1 || i === 3,
      calls: 4,
      triangles: 90,
      shadowTriangles: 30,
      width: i < 5 ? 360 : 720,
      height: 800,
    })),
    tasks: [
      { start: 0, duration: 80 },
      { start: 35, duration: 61 },
    ],
    links: [{ start: 18, duration: 2 }],
    gpu: 'test',
    renderers: 1,
    lost: false,
    hidden: false,
  }
}
test('a slow result transition stays separate from play and held poses do not count as renders', () => {
  const report = summarizeGame(recording(), 10, 150, true)
  assert.equal(report.callbacks.maxMs, 80)
  assert.equal(report.transitions.at(-1)?.gapMs, 85)
  assert.deepEqual(
    report.callbacksByPhase.map((p) => [p.phase, p.p95]),
    [
      ['playing', 10],
      ['result', 10],
    ],
  )
  assert.equal(report.three?.frames, 2)
  assert.equal(report.three?.meanShadowTriangles, 30)
  assert.equal(report.maxPreSampleTaskMs, 80)
  assert.equal(report.maxSampleTaskMs, 61)
  assert.equal(report.shaderLinks, 1)
  assert.deepEqual(report.canvasAtEnd, [720, 800])
  assert.ok(report.recommendations.some((r) => r.includes('resolution changed')))
})
test('an idle menu or lost context cannot establish game render rate', () => {
  const data = recording()
  for (const frame of data.frames) {
    frame.rendered = false
    frame.phase = 'idle'
  }
  const result = summarizeGame(data, 10, 150, false)
  assert.equal(result.three?.fps, 0)
  assert.ok(result.recommendations.some((r) => r.includes('No playing')))
  assert.equal(summarizeGame({ ...data, renderers: 0 }, 10, 150, false).three, null)
  for (const flag of ['hidden', 'lost'])
    assert.throws(() => summarizeGame({ ...data, [flag]: true }, 10, 150, true))
  assert.throws(() => summarizeGame(data, 10, 15, false), /Insufficient/)
})
test('invalid benchmark targets and durations fail before opening a browser', async () => {
  for (const url of ['file:///tmp/index.html', 'https://user:secret@example.com'])
    await assert.rejects(measureGame('benchmark', { url }), /without credentials/)
  for (const seconds of ['-1', '0', '0.5', 'Infinity', '601'])
    await assert.rejects(measureGame('inspect', { seconds }), /seconds/)
})
