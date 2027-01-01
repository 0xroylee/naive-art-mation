import { Context, Effect, Layer, Schema } from 'effect'
import { Foley, seeded, share } from './index.ts'

export function decodeJournal<const A extends readonly string[]>(actions: A) {
  const input = Schema.Struct({
    action: Schema.Literals(actions),
    at: Schema.Number.check(Schema.isFinite(), Schema.isGreaterThanOrEqualTo(0)),
  })
  const schema = Schema.Struct({
    seed: Schema.Number.check(Schema.isInt(), Schema.isBetween({ minimum: 0, maximum: 0xffffffff })),
    inputs: Schema.Array(input).check(
      Schema.makeFilter(
        (items) => items.every((item, i) => !i || item.at >= items[i - 1].at) || 'Unordered inputs',
      ),
    ),
  })
  return Schema.decodeUnknownSync(schema)
}

export class Clock extends Context.Service<Clock, { now: () => number }>()('nam/Clock') {}
export class SeededRandom extends Context.Service<SeededRandom, { next: () => number }>()(
  'nam/SeededRandom',
) {}
export class AssetStore extends Context.Service<
  AssetStore,
  { read: (url: string) => Effect.Effect<ArrayBuffer, Error> }
>()('nam/AssetStore') {}
export class Audio extends Context.Service<Audio, Pick<Foley, 'unlock' | 'tone' | 'noise' | 'toggle'>>()(
  'nam/Audio',
) {}
export class Share extends Context.Service<
  Share,
  { send: (...args: Parameters<typeof share>) => Effect.Effect<void, Error> }
>()('nam/Share') {}

const randomLayer = (seed: number) => Layer.sync(SeededRandom, () => ({ next: seeded(seed) }))
export const browserLayer = (seed: number) =>
  Layer.mergeAll(
    randomLayer(seed),
    Layer.succeed(Clock, { now: () => performance.now() }),
    Layer.effect(
      Audio,
      Effect.acquireRelease(
        Effect.sync(() => new Foley()),
        (audio) => Effect.sync(() => audio.dispose()),
      ),
    ),
    Layer.succeed(AssetStore, {
      read: (url) =>
        Effect.tryPromise({
          try: async (signal) => {
            const response = await fetch(url, { signal })
            if (!response.ok) throw new Error(url + ' HTTP ' + response.status)
            return response.arrayBuffer()
          },
          catch: (e) => new Error(String(e)),
        }),
    }),
    Layer.succeed(Share, {
      send: (...args) => Effect.tryPromise({ try: () => share(...args), catch: (e) => new Error(String(e)) }),
    }),
  )
export function testLayer(seed: number, files: ReadonlyMap<string, ArrayBuffer> = new Map()) {
  let now = 0
  const events: string[] = []
  const layer = Layer.mergeAll(
    randomLayer(seed),
    Layer.succeed(Clock, { now: () => now }),
    Layer.succeed(AssetStore, {
      read: (url) => {
        const data = files.get(url)
        return data ? Effect.succeed(data.slice(0)) : Effect.fail(new Error('Missing ' + url))
      },
    }),
    Layer.succeed(Audio, {
      unlock() {
        events.push('unlock')
      },
      tone(hz) {
        events.push('tone ' + hz)
      },
      noise() {
        events.push('noise')
      },
      toggle() {
        events.push('toggle')
      },
    }),
    Layer.succeed(Share, {
      send: (_, url) =>
        Effect.sync(() => {
          events.push(url)
        }),
    }),
  )
  return {
    layer,
    events,
    advance(ms: number) {
      if (ms < 0 || !Number.isFinite(ms)) throw new RangeError('Invalid delay')
      now += ms
    },
  }
}
