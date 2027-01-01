import { expect, test } from 'bun:test'
import { game, demo } from '../games/freeze/src/rules.ts'
test('full winning round is independent of the render schedule', () => {
  const inputs = [
    ...demo.inputs,
    { at: 13900, action: 'release' as const },
    { at: 16200, action: 'press' as const },
  ]
  const journal = { ...demo, inputs }
  for (const fps of [30, 60, 120, 0]) {
    const live = game.start(journal.seed)
    let frame = 0
    for (const { action, at } of inputs) {
      while (frame < at) {
        live.sample(frame)
        frame += 1000 / fps
      }
      live.input(action, at)
      expect(live.sample(at)).toEqual(game.seek(journal, at))
    }
    const result = live.sample(17400)
    expect(result).toEqual(game.seek(journal, 17400))
    expect(result.status).toBe('won')
    expect(result.score).toBe(100)
    expect(live.sample(3000)).toEqual(game.seek(journal, 3000))
  }
})
test('watch deadline is inclusive even when no frames rendered', () => {
  const round = game.start(0)
  round.input('press', 0)
  round.input('release', 2800)
  expect(round.sample(9000).status).toBe('lost')
})

test('eye contact wins a tie, and only a successful escape scores 100', () => {
  const finish = (at: number) =>
    game.seek(
      {
        ...demo,
        inputs: [...demo.inputs, { at: 13900, action: 'release' }, { at, action: 'press' }],
      },
      19400,
    )
  expect(finish(18700)).toMatchObject({ elapsed: 19400, status: 'lost', score: 99 })
  expect(finish(18699)).toMatchObject({ elapsed: 19399, status: 'won', score: 100 })
})
