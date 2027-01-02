import { expect, test } from 'bun:test'
import { initial, velocity, pace } from '../src/pace'
import { rideSong } from '../src/songs/ride'
import { route } from '../src/rules'
import { inputs } from '../src/input'
import { addBand } from '../src/music/groove'
import { validateSong } from '../src/music/songpack'

const song = rideSong()
function perfect(n: number) {
  const run = route(song)
  for (let i = 0; i < n; i++) {
    const note = run.noteAt(i)
    run.down(note.lane, note.ms)
  }
  return run
}
test('a thumb chord retains its original timestamp ahead of later keyboard input', () => {
  const presses: unknown[] = []
  const q = inputs((lane, ms) => presses.push([lane, ms]))
  q.down('left', 380, true)
  q.down('right', 410)
  q.down('right', 440, true)
  q.flush(1000)
  expect(presses).toEqual([
    ['horn', 380],
    ['right', 410],
  ])
})
test('the public chart and offbeat band play without a recording', () => {
  validateSong(song)
  const tempo = route(song).tempo!
  const out = [new Float32Array(tempo.samples * 4)]
  addBand(
    out,
    [0, 1, 2, 3].map((i) => tempo.section(i)),
    tempo.count,
  )
  expect(out[0].every(Number.isFinite)).toBe(true)
  expect(out[0].some((v) => Math.abs(v) > 0.01)).toBe(true)
})
test('unlimited riders mirror lanes and accelerate on a continuous clock', () => {
  const run = perfect(5000)
  expect(run.state.riders).toBe(5000 + initial)
  expect(run.state.longest).toBe(5000)
  expect(run.state.overAt).toBeNull()
  expect(run.state.changes.length).toBeLessThanOrEqual(5)
  expect(run.noteAt(5001).ms - run.noteAt(5000).ms).toBeLessThan(650)
  const last = run.state.changes.at(-1)!
  expect(pace(last.ms + 400, last).distance).toBeGreaterThan(last.metres)
  expect(velocity(initial + 20) - velocity(initial + 19)).toBeGreaterThan(
    velocity(initial + 1) - velocity(initial),
  )
  expect(perfect(74).noteAt(74).lane).not.toBe(perfect(0).noteAt(0).lane)
})
test('each miss drops four percent of the current roof and takes just a quarter speed step', () => {
  const run = perfect(87)
  for (const expected of [96, 92, 88]) {
    run.advance(run.noteAt(run.state.notes).ms + 111)
    expect(run.state.riders).toBe(expected)
  }
  expect(run.state.momentum).toBe(99.25)
  expect(run.state.streak).toBe(0)
  expect(run.state.peak).toBe(100)
  expect(run.state.longest).toBe(87)
  const end = run.advance(180000)
  expect(end.riders).toBe(0)
  expect(end.overAt).not.toBeNull()
  const notes = end.notes
  run.advance(290000)
  expect(run.state.notes).toBe(notes)
})
test('holding scores the whole chain once, release stops the chain', () => {
  for (const held of [true, false]) {
    const run = perfect(5)
    const note = run.noteAt(5)
    expect(note.chain?.length).toBe(3)
    const button = { lane: note.lane, held: true }
    run.down(note.lane, note.ms, false, button)
    button.held = held
    run.advance(note.ms + 1650)
    expect(run.state.hits).toBe(held ? 8 : 6)
    expect(run.state.streak).toBe(held ? 8 : 0)
    expect(run.holding()).toBeUndefined()
  }
})
test('late input compensation preserves the real boarding timestamp', () => {
  const run = route(song, undefined, 128)
  const note = run.noteAt(0)
  run.advance(note.ms + 126)
  run.down(note.lane, note.ms + 128)
  expect(run.state.last?.grade).toBe('excellent')
  expect(run.state.changes[0].ms).toBe(note.ms + 128)
})
