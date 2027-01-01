import assert from 'node:assert/strict'
import { round, advance, move, duration, warning, radius } from '../src/rules.ts'

assert.equal(duration, 15)
const game = round(42)
const first = game.next
advance(game, first - 0.001)
assert.equal(game.target, null)
advance(game, 0.001)
assert.equal(game.target, 0.5)
move(game, 2)
advance(game, warning - 0.001)
assert.equal(game.target, 0.5)
assert.equal(game.score, 0)
assert(game.x <= 1 && game.x > 0.5 + radius)
advance(game, 0.002)
assert.equal(game.score, 1)
assert.equal(game.target, null)
assert.notEqual(game.next - first, first)
const still = round(42)
advance(still, duration + 1)
assert.equal(still.phase, 'lost')
assert.equal(still.time, first + warning)

function play(hz, strategy, delay, seed) {
  const g = round(seed)
  let clear = Infinity,
    minClear = Infinity,
    random = seed,
    next = strategy === 'first-lock' ? Infinity : 0,
    step = 0
  for (let i = 0; i <= duration * hz && g.phase === 'playing'; i++) {
    if (strategy === 'first-lock' && g.target !== null && step === 0) next = g.next + delay
    if (g.target !== null && Math.abs(g.x - g.target) > radius) {
      if (clear === Infinity) clear = g.next + warning - g.time
    } else clear = Infinity
    // Only the first lock sets this clock. Subsequent moves use the mean attack period.
    if (strategy === 'first-lock' && g.time >= next) {
      move(g, step++ % 2 ? 0 : 1)
      next += 1.48
    } else if (
      (strategy === 'cue' || strategy === 'alternate') &&
      g.target !== null &&
      step === g.score &&
      g.time >= g.next + delay
    ) {
      move(g, strategy === 'alternate' ? 1 - (step % 2) : Number(g.target < 0.5))
      step++
    } else if (strategy === 'rhythmic' && g.time >= next) {
      move(g, step++ % 2 ? 0 : 1)
      next += 0.6
    } else if (strategy === 'random' && g.time >= next) {
      random = (Math.imul(random, 1664525) + 1013904223) >>> 0
      move(g, random / 2 ** 32)
      next += 0.35
    }
    const before = g.score
    advance(g, 1 / hz)
    if (g.score > before) {
      minClear = Math.min(minClear, clear === Infinity ? 0 : clear)
    }
  }
  assert.notEqual(g.phase, 'playing')
  if (g.phase === 'won') assert.equal(g.time, duration)
  return { ...g, minClear }
}
const report = []
for (const hz of [30, 60, 120]) {
  for (const [strategy, delay] of [
    ['idle', 0],
    ['random', 0],
    ['rhythmic', 0],
    ['first-lock', 0.2],
    ['alternate', 0.2],
    ['cue', 0.2],
    ['cue', 0.45],
    ['cue', 0.72],
  ]) {
    const games = Array.from({ length: 64 }, (_, i) => play(hz, strategy, delay, i + 1))
    const wins = games.filter((g) => g.phase === 'won').length
    if ((strategy === 'cue' || strategy === 'alternate') && delay < 0.5) {
      assert.equal(wins, games.length)
      assert(games.every((g) => g.score >= 8))
    } else if (strategy === 'first-lock') assert(wins > 0 && wins < games.length)
    else assert(wins < games.length / 2)
    if (strategy === 'idle') assert.equal(wins, 0)
    const meanScore = games.reduce((sum, g) => sum + g.score, 0) / games.length
    const minClearMs = wins
      ? Math.floor(1000 * Math.min(...games.filter((g) => g.phase === 'won').map((g) => g.minClear)))
      : null
    report.push({ hz, strategy, delay, wins, rounds: games.length, meanScore, minClearMs })
  }
}
console.log(JSON.stringify({ duration, warning, radius, report }))
