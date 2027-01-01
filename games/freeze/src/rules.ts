import { defineGame } from '@naive-art-mation/engine'

export const duration = 12000
// Start of warning, eye contact (null for a feint), looking away again.
const glances = [
  [2000, 2800, 4000],
  [5200, null, 5950],
  [6800, 7400, 8600],
  [10000, 10500, 11500],
] as const
export function cueAt(ms: number) {
  const t = ms % duration
  for (const [warning, watch, end] of glances) {
    if (t >= warning && t < end) return watch !== null && t >= watch ? 'watch' : 'warning'
  }
  return 'safe'
}

type Round = {
  status: 'ready' | 'playing' | 'won' | 'lost'
  held: boolean
  score: number
  elapsed: number
  changedAt: number
  heldSince: number
  banked: number
}
export type Action = 'press' | 'release'
export const game = defineGame<Round, Action>({
  initial: () => ({
    status: 'ready',
    held: false,
    score: 0,
    elapsed: 0,
    changedAt: 0,
    heldSince: 0,
    banked: 0,
  }),
  advance(state, now) {
    if (state.status !== 'playing') return
    if (!state.held) {
      state.elapsed = now
      return
    }
    // A held press can't cross a full cycle. Check the first collision even
    // if the entire glance fell between two frames (e.g. after tab suspension).
    const start = state.heldSince
    const phase = start % duration
    let catchAt = start - phase + duration + glances[0][1]
    for (const [, watch, end] of glances) {
      if (watch !== null && phase < end) {
        catchAt = start + Math.max(0, watch - phase)
        break
      }
    }
    const finish = start + 7500 - state.banked
    state.elapsed = Math.min(now, catchAt, finish)
    state.score = Math.min(99, Math.floor((state.banked + (state.elapsed - start)) / 75))
    if (state.elapsed === catchAt) state.status = 'lost'
    else if (state.elapsed === finish) {
      state.status = 'won'
      state.score = 100
    }
    if (state.status !== 'playing') state.held = false
  },
  input(state, action, at) {
    if (state.status === 'ready' && action === 'press') {
      state.status = 'playing'
      state.elapsed = at
    }
    if (state.status !== 'playing') return
    if (state.held === (action === 'press')) return
    if (state.held) state.banked += at - state.heldSince
    else state.heldSince = at
    state.changedAt = at
    state.held = action === 'press'
    if (state.held && cueAt(at) === 'watch') {
      state.status = 'lost'
      state.held = false
    }
  },
})

export const demo = {
  seed: 1,
  inputs: [0, 2000, 4200, 5100, 6100, 6700, 8800, 9900, 11700].map((at, i) => ({
    at,
    action: (i % 2 ? 'release' : 'press') as Action,
  })),
}
