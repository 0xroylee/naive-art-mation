import { tempoMap } from './music/tempo'
import { initial, pace, velocity, missPenalty, type Event } from './pace'
import { inputs, type Button } from './input'
import { judge, type Verdict } from './music/judge'
import type { Lane, Song } from './music/songpack'
import { passenger, road } from './world'

export function route(
  song: Song,
  onVerdict?: (change: Event, hit: boolean) => void,
  offset = 0,
  onGesture?: (lane: Lane, ms: number) => void,
) {
  // The gentle opening is heard once. Subsequent loops repeat the rhythm
  // and mirror the directions while keeping every note on the audio clock.
  const tempo = tempoMap(song)
  const repeatFrom = song.wholeLoop ? 0 : 15600
  const loop = song.chart.filter((n) => n.ms >= repeatFrom)
  function noteAt(index: number) {
    if (tempo) {
      const absolute = index + (song.leadNotes ?? 0)
      const note = song.chart[absolute % tempo.count]
      const mirror = Math.floor(absolute / tempo.count) % 2 === 1
      const lane =
        !mirror || note.lane === 'horn'
          ? note.lane
          : note.lane === 'left'
            ? ('right' as const)
            : ('left' as const)
      return { ...note, lane, ms: tempo.time(index) }
    }
    index += song.leadNotes ?? 0
    if (index < song.chart.length) return song.chart[index]
    const n = index - song.chart.length
    const pass = Math.floor(n / loop.length)
    const slot = n % loop.length
    const ms = song.durationMs + pass * (song.durationMs - repeatFrom) + loop[slot].ms - repeatFrom
    const { lane, chain } = loop[slot]
    return {
      ms,
      chain,
      lane: lane === 'horn' || pass % 2 ? lane : lane === 'left' ? ('right' as const) : ('left' as const),
    }
  }
  const run = judge(noteAt)
  const state = {
    momentum: initial,
    riders: initial,
    peak: initial,
    loose: 0,
    saved: 0,
    streak: 0,
    longest: 0,
    hits: 0,
    notes: 0,
    last: undefined as Verdict | undefined,
    changes: [] as Event[],
    overAt: null as number | null,
  }
  function apply(verdicts: Verdict[]) {
    for (const verdict of verdicts) {
      if (state.overAt !== null) break
      const { lane, grade } = verdict
      const ms = verdict.atMs + offset
      const before = state.riders
      const miss = grade === 'miss'
      // Recalculate from the active roof on each miss. Even the last
      // passenger can fall, and the permanent cabin is never at risk.
      const loss = Math.max(1, Math.round(before * 0.04))
      state.saved = grade === 'excellent' ? state.loose : 0
      state.loose = grade === 'good' ? Math.min(3, state.loose + 1) : 0
      state.riders = miss ? Math.max(0, before - loss) : before + 1
      state.streak = miss ? 0 : state.streak + 1
      state.longest = Math.max(state.longest, state.streak)
      state.peak = Math.max(state.peak, state.riders)
      state.notes++
      if (!miss) state.hits++
      state.last = { ...verdict, atMs: ms, ms: verdict.ms + offset }
      const { speed, distance } = pace(ms, state.changes.at(-1))
      const position = passenger(road(distance / 3.6, 300, speed), {
        lane: lane === 'horn' ? 'left' : lane,
        msAhead: verdict.ms - ms + offset,
      })
      const sourceMs = tempo?.at(ms).sourceMs ?? ms
      state.momentum += miss ? -missPenalty : 1
      const toSpeed = velocity(state.momentum)
      tempo?.commit(verdict.index, state.momentum)
      const change = {
        ms,
        sourceMs,
        fromSpeed: speed,
        toSpeed,
        lane,
        grade,
        chain: verdict.chain,
        before,
        after: state.riders,
        durationMs: miss ? 300 : 510,
        position,
        metres: distance,
      }
      state.changes.push(change)
      if (state.changes.length > 5) state.changes.shift()
      if (!state.riders) state.overAt = ms
      onVerdict?.(change, !miss)
    }
  }
  let anchor: Button | undefined
  function holding() {
    const last = state.last
    return anchor?.held &&
      last?.chain &&
      last.grade !== 'miss' &&
      last.chain.step < last.chain.length &&
      last.lane === anchor.lane
      ? anchor.lane
      : undefined
  }
  function sustain(ms: number) {
    while (state.overAt === null && holding()) {
      const next = noteAt(state.notes)
      if (
        !next.chain ||
        next.chain.step !== state.last!.chain!.step + 1 ||
        next.lane !== anchor!.lane ||
        next.ms > ms - offset
      )
        break
      onGesture?.(next.lane, next.ms + offset)
      apply(run.press(next.lane, next.ms))
    }
  }
  // Apply misses in order. An ejection changes the following interval
  // even when a stalled frame crosses several targets at once.
  function catchUp(ms: number) {
    while (state.overAt === null) {
      const expired = run.advance(ms - offset, 1)
      if (!expired.length) return
      apply(expired)
    }
  }
  const pending = inputs((lane, ms, button) => {
    if (state.overAt !== null) return
    sustain(ms)
    catchUp(ms)
    if (state.overAt !== null) return
    onGesture?.(lane, ms)
    const verdicts = run.press(lane, ms - offset)
    if (verdicts.length) anchor = button
    apply(verdicts)
  })
  function advance(ms: number) {
    if (state.overAt === null) {
      const through = pending.flush(ms)
      sustain(through)
      catchUp(through)
    }
    return state
  }
  function down(lane: Lane, ms: number, thumb = false, button?: Button) {
    if (state.overAt === null) pending.down(lane, ms, thumb, button)
  }
  return { state, down, advance, noteAt, holding, tempo }
}
export type State = ReturnType<typeof route>['state']
