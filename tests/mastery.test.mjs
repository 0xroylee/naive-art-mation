import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { round, advance, move, warning, radius } from '../packages/game/src/rules.ts'

test('checking each warning beats adopting the average rhythm after the first warning', () => {
  const { report } = JSON.parse(
    execFileSync(process.execPath, ['packages/game/tests/check.mjs'], { encoding: 'utf8' }),
  )
  for (const hz of [30, 60, 120]) {
    const row = (strategy, delay = 0.2) =>
      report.find((r) => r.hz === hz && r.strategy === strategy && r.delay === delay)
    const partial = row('first-lock')
    const full = row('cue')
    assert(partial, 'Missing first-lock comparison')
    assert(partial.wins > row('rhythmic', 0).wins && partial.wins < full.wins)
    assert(partial.meanScore < full.meanScore)
    assert.equal(row('alternate').wins, full.wins)
    assert.equal(full.wins, 64)
    assert.equal(row('cue', 0.45).wins, full.wins)
    assert(full.minClearMs > row('cue', 0.45).minClearMs + 180)
  }
})

function replay(frame) {
  const g = round(42)
  function until(time) {
    while (g.time + frame < time && g.phase === 'playing') advance(g, frame)
    advance(g, time - g.time)
  }
  until(0.75)
  move(g, 1)
  until(1.5)
  move(g, 0)
  until(2.4)
  move(g, 1)
  until(15)
  return [g.phase, g.score, g.time, g.strike.x, g.x]
}

test('same timestamped moves resolve the same hit across frame rates and a stalled frame', () => {
  const stalled = replay(Infinity)
  assert.equal(stalled[0], 'lost')
  assert(stalled[1] > 0)
  for (const hz of [30, 60, 120]) assert.deepEqual(replay(1 / hz), stalled)
})

test('an exact radius still counts as contact', () => {
  const g = round(42)
  advance(g, g.next)
  move(g, g.x + radius)
  advance(g, warning)
  assert.equal(g.phase, 'lost')
})
