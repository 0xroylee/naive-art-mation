import type { Event } from '../pace'
import { level } from './radio'
import type { Pack, Song, Stroke } from './songpack'
import { rate, type Voice, voices } from './voices'
import { wav } from './wav'

export const gameLevel = 1.15 * 1.3 * 1.35
export const gain: Record<Voice, number> = {
  khartal: 0.085 * gameLevel,
  dha: 0.17 * gameLevel,
  ge: 0.15 * gameLevel,
  na: 0.125 * gameLevel,
  ti: 0.21 * gameLevel,
  horn: 0.093 * gameLevel,
}
// Avoid stacking a bright clack over every drum. A held note gets a
// softer tick on the inner beats and a single accent as it finishes.
export function feedback(e: Event, loopMs: number, recording: boolean): Stroke {
  const voice =
    e.grade === 'miss'
      ? 'ge'
      : e.lane === 'horn'
        ? 'horn'
        : e.chain && e.chain.step > 1
          ? e.chain.step === e.chain.length
            ? 'khartal'
            : 'ti'
          : e.lane === 'left'
            ? 'dha'
            : 'na'
  const busy = recording && e.sourceMs % loopMs >= 6396
  const scale = (busy ? 0.86 : 1) * (voice === 'ti' ? 0.52 : 1)
  return { ms: e.ms, voice, scale }
}
export type Layer = 'khartal' | 'dholak'
export function layer(voice: Voice) {
  return voice === 'horn' ? null : voice === 'khartal' ? 'khartal' : 'dholak'
}
export function nextMatra(song: Song, ms: number) {
  return song.matras.find((t) => t > ms) ?? song.durationMs
}

export interface Performance {
  // Pass actual verdict times, before the next-matra quantization.
  changes?: { ms: number; riders: number }[]
  // Immediate feedback, separate from the authored song strokes.
  hits?: Stroke[]
}
const frame = (ms: number) => Math.round((ms * rate) / 1000)

export function renderSong(
  { song, track }: Pack,
  take: Performance = {},
  fromMs = 0,
  toMs = song.durationMs,
) {
  const start = frame(fromMs),
    end = frame(toMs)
  const out = [new Float32Array(end - start), new Float32Array(end - start)]
  const changes = (take.changes ?? []).map(({ ms, riders }) => ({ at: frame(nextMatra(song, ms)), riders }))
  let riders = 0,
    index = 0
  const sounds = voices()
  const events = [
    ...song.strokes.map((s) => ({ ...s, queued: true })),
    ...(take.hits ?? []).map((s) => ({ ...s, queued: false })),
  ]
  // Gate the whole tail, too, when a musician falls off.
  const drums = new Float32Array(end - start),
    bells = new Float32Array(end - start)
  for (const { ms, voice, queued, scale = 1 } of events) {
    const at = frame(ms)
    const bus = queued ? layer(voice) : null
    const samples = sounds[voice]
    for (let i = Math.max(0, start - at); i < samples.length && at + i < end; i++) {
      const j = at + i - start,
        x = samples[i] * gain[voice] * scale
      if (bus === 'dholak') drums[j] += x
      else if (bus === 'khartal') bells[j] += x
      else {
        out[0][j] += x
        out[1][j] += x
      }
    }
  }
  for (let i = start; i < Math.min(end, track.left.length); i++) {
    while (index < changes.length && changes[index].at <= i) riders = changes[index++].riders
    const [mono, stereo] = track.levels[level(riders)]
    const j = i - start
    const common = mono * track.narrow[i] + (riders >= 8 ? drums[j] : 0) + (riders >= 3 ? bells[j] : 0)
    out[0][j] += common + stereo * track.left[i]
    out[1][j] += common + stereo * track.right[i]
  }
  return out
}

export function soundtrack(pack: Pack, take: Performance = {}, fromMs = 0, toMs = pack.song.durationMs) {
  const bytes = wav(renderSong(pack, take, fromMs, toMs))
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return 'data:audio/wav;base64,' + btoa(binary)
}
