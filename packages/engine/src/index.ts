export * from './browser.ts'
export type Input<A> = { readonly at: number; readonly action: A }
export type Journal<A> = { readonly seed: number; readonly inputs: readonly Input<A>[] }
export function seeded(seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Expected uint32 seed')
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
}

function checkTime(ms: number, min = 0) {
  if (!Number.isFinite(ms) || ms < min) throw new RangeError('Expected ordered, nonnegative milliseconds')
}

// Advance must resolve every deadline crossed, including a deadline exactly at an input.
export function defineGame<S, A extends string>(rules: {
  initial: (random: () => number) => S
  advance: (state: S, now: number) => void
  input: (state: S, action: A, at: number) => void
}) {
  function seek({ seed, inputs }: Journal<A>, ms: number) {
    checkTime(ms)
    const state = rules.initial(seeded(seed))
    let previous = 0
    for (const { at, action } of inputs) {
      checkTime(at, previous)
      if (at > ms) break
      rules.advance(state, at)
      rules.input(state, action, at)
      previous = at
    }
    rules.advance(state, ms)
    return state
  }
  function start(seed: number) {
    const inputs: Input<A>[] = []
    const journal: Journal<A> = { seed, inputs }
    let state = rules.initial(seeded(seed)),
      last = 0
    function sample(ms: number) {
      checkTime(ms)
      if (ms < last || ms < (inputs.at(-1)?.at ?? 0)) return seek(journal, ms)
      rules.advance(state, ms)
      last = ms
      return state
    }
    function input(action: A, at: number) {
      checkTime(at, inputs.at(-1)?.at)
      // A queued pointer event may be older than the last animation callback.
      if (at < last) state = seek(journal, at)
      else rules.advance(state, at)
      rules.input(state, action, at)
      last = at
      inputs.push({ action, at })
    }
    return { journal, sample, input }
  }
  return { start, seek }
}
