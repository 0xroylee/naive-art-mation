import { velocity, initial } from '../pace'
import type { Song } from './songpack'
import { rate } from './voices'

export const previousBedLevel = 0.0897039
export const bedLevel = previousBedLevel * 0.75
const framesPerMs = rate / 1000
export function targetTempo(momentum: number) {
  // The same road speed curve drives the music, with a gentler range
  // to keep the words clear and leave room between two input windows.
  const extra = Math.max(0, (velocity(momentum) - velocity(initial)) * 3.6)
  return 1 + (0.3 * extra) / Math.hypot(100, extra)
}
export interface Section {
  id: number
  frame: number
  length: number
  speed: number
}

// Each two-beat section starts on an exact audio sample. The judgement
// inside it can change the following section, never the one already playing.
export function tempoMap(song: Song) {
  if (!song.wholeLoop) return
  const count = song.chart.length
  const samples = Math.round((song.durationMs * framesPerMs) / count)
  const lead = song.leadNotes ?? 0
  const pickup = song.chart[0].ms
  const history: Section[] = [{ id: 0, frame: 0, length: samples, speed: 1 }]
  function section(id: number): Section {
    for (let i = history.length - 1; i >= 0; i--) {
      const anchor = history[i]
      if (id >= anchor.id) return { ...anchor, id, frame: anchor.frame + (id - anchor.id) * anchor.length }
    }
    throw RangeError('Expired section')
  }
  function at(ms: number) {
    const frame = ms * framesPerMs
    let anchor = history[0]
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].frame <= frame) {
        anchor = history[i]
        break
      }
    }
    const position = anchor.id + (frame - anchor.frame) / anchor.length
    return { speed: anchor.speed, sourceMs: (position * samples) / framesPerMs }
  }
  function commit(index: number, momentum: number) {
    const current = section(index + lead)
    const target = targetTempo(momentum)
    const step = Math.max(-0.035, Math.min(0.035, target - current.speed))
    const length = Math.round(samples / (current.speed + step))
    const next = {
      id: current.id + 1,
      frame: current.frame + current.length,
      length,
      speed: samples / length,
    }
    history.push(next)
    if (history.length > 16) history.shift()
  }
  function time(index: number) {
    // Keep the transient at the same offset from the start of each section.
    return section(index + lead).frame / framesPerMs + pickup
  }
  return { section, at, commit, time, samples, count }
}
export type TempoMap = NonNullable<ReturnType<typeof tempoMap>>
