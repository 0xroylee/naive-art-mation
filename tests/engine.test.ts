import { test, expect } from 'bun:test'
import { defineGame, challenge, readTarget, line, preferred } from '@naive-art-mation/engine'
import { decodeJournal } from '@naive-art-mation/engine/services'

const game = defineGame({
  initial: (random) => ({ start: random(), since: 0, offset: 0, value: 0 }),
  advance(s, now) {
    s.value = s.offset + (now - s.since) * s.start
  },
  input(s, action: 'reverse', at) {
    s.offset = s.value
    s.since = at
    s.start *= -1
  },
})
test('seek is independent of renders, equal timestamps preserve insertion order', () => {
  const live = game.start(90)
  live.input('reverse', 120)
  live.sample(180)
  live.input('reverse', 240)
  live.input('reverse', 240)
  expect(live.sample(399)).toEqual(game.seek(live.journal, 399))
  expect(game.seek(live.journal, 120).value).toBeGreaterThan(0)
  expect(() => live.input('reverse', 20)).toThrow()
  expect(() => game.seek(live.journal, -2)).toThrow()
})
const input = (at: number) => ({ at, action: 'reverse' as const })

test('external journal rejects unknown actions, unsorted inputs and unsafe seeds', () => {
  const decode = decodeJournal(['reverse'])
  const data = { seed: 0, inputs: [input(0), input(1.5)] }
  expect(decode(data)).toEqual(data)
  for (const bad of [
    { seed: -1 },
    { seed: 2 ** 32 },
    { inputs: [input(2), input(0)] },
    { inputs: [input(NaN)] },
    { inputs: [{ at: 1, action: 'typo' }] },
  ])
    expect(() => decode({ ...data, ...bad })).toThrow()
})
test('challenge URL and language fallback', () => {
  expect(challenge(10, 'https://adapters.test/path/?replay=1#ignore')).toBe(
    'https://adapters.test/path/?beat=10',
  )
  expect(readTarget('?beat=0')).toBe(0)
  for (const query of ['?beat=-1', '?beat=01', '?beat=3&beat=4', '?beat=1.1', '?beat=1e3'])
    expect(readTarget(query)).toBe(-1)
  expect(line(['一', '二', 'three'], preferred(null, ['fr', 'ja-JP']))).toBe('二')
})

import { Effect } from 'effect'
import { testLayer, Clock, Audio, AssetStore, Share, SeededRandom } from '@naive-art-mation/engine/services'
async function run() {
  const adapters = testLayer(12, new Map([['actor', new ArrayBuffer(10)]]))
  const value = await Effect.runPromise(
    Effect.gen(function* () {
      const clock = yield* Clock,
        random = yield* SeededRandom
      const file = yield* (yield* AssetStore).read('actor')
      ;(yield* Audio).tone(400, 1)
      adapters.advance(100)
      yield* (yield* Share).send(new File([], 'adapters.png'), 'https://example.org', 'demo')
      return [clock.now(), file.byteLength, random.next()]
    }).pipe(Effect.provide(adapters.layer)),
  )
  expect(adapters.events).toEqual(['tone 400', 'https://example.org'])
  return value
}

test('isolated adapters replay the same clock, random, assets, sound and shares', async () => {
  expect(await run()).toEqual(await run())
})
