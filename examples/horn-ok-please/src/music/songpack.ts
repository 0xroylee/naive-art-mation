import { rideSong } from '../songs/ride'
import { radio } from './radio'
import type { Voice } from './voices'
import { rate } from './voices'

export type Lane = 'left' | 'right' | 'horn'
export interface ChartNote {
  chain?: { step: number; length: number }
  ms: number
  lane: Lane
}
export interface Stroke {
  scale?: number
  ms: number
  voice: Voice
}
export interface Song {
  wholeLoop?: boolean
  leadNotes?: number
  durationMs: number
  // All times are relative to playback start, in milliseconds.
  matras: number[]
  gridMs: number[]
  chart: ChartNote[]
  strokes: Stroke[]
}
export interface Beats {
  file: string
  gridMs: number[]
  halfMs?: number[]
}
export interface Chart {
  startMs?: number
  chart: ChartNote[]
  strokes?: Stroke[]
}
export interface Pack {
  song: Song
  clip?: AudioBuffer
  track: ReturnType<typeof radio>
}

export function validateSong(song: Song) {
  if (!Number.isFinite(song.durationMs) || song.durationMs <= 0 || !song.chart.length || !song.matras.length)
    throw Error('Empty song')
  for (const times of [song.gridMs, song.matras, song.chart.map((n) => n.ms)]) {
    let previous = -1
    for (const t of times) {
      if (!Number.isFinite(t) || t < 0 || t >= song.durationMs || t <= previous)
        throw Error('Invalid or unordered song times')
      previous = t
    }
  }
  let previous = -1
  const sounds = new Set<number>()
  for (const { ms, voice } of song.strokes) {
    if (
      !Number.isFinite(ms) ||
      ms < 0 ||
      ms < previous ||
      ms >= song.durationMs ||
      !['dha', 'ge', 'na', 'ti', 'horn', 'khartal'].includes(voice)
    )
      throw Error('Invalid overlay')
    sounds.add(ms)
    previous = ms
  }
  for (const { ms, lane } of song.chart) {
    if (!['left', 'right', 'horn'].includes(lane)) throw Error('Unknown lane')
    if (!song.gridMs.some((t) => Math.abs(ms - t) <= 10)) throw Error('Off beat at ' + ms)
    if (!song.wholeLoop && !sounds.has(ms)) throw Error('No sound at ' + ms)
  }
}

// beats.json uses source times. chart.json can trim the lead-in with startMs.
export function readSong(beats: Beats, data: Chart, sourceMs: number, wholeLoop = false): Song {
  const start = data.startMs ?? 0
  if (!Number.isFinite(start) || start < 0) throw Error('Invalid track offset')
  const shift = (times: number[]) => times.filter((t) => t >= start).map((t) => t - start)
  const matras = shift(beats.gridMs)
  const gridMs = matras.concat(shift(beats.halfMs ?? []))
  gridMs.sort((a, b) => a - b)
  const strokes =
    data.strokes ??
    data.chart.flatMap(({ ms, lane }, i): Stroke[] => {
      if (lane === 'horn') return [{ ms, voice: 'horn' }]
      return [
        { ms, voice: (['dha', 'ge', 'na', 'ti'] as const)[i % 4] },
        { ms, voice: 'khartal' },
      ]
    })
  const song = {
    wholeLoop,
    leadNotes: wholeLoop ? 3 : 0,
    durationMs: sourceMs - start,
    matras,
    gridMs,
    chart: data.chart,
    strokes,
  }
  validateSong(song)
  return song
}

export async function loadSong(
  name = new URLSearchParams(location.search).get('song') ??
    document.documentElement.dataset.song ??
    'default',
): Promise<Pack> {
  if (!import.meta.env.DEV || (name !== 'owner' && name !== 'ride')) {
    const song = rideSong()
    validateSong(song)
    return { song, track: radio(new Float32Array(), new Float32Array()) }
  }
  const root = 'song/' + name + '/'
  async function get(path: string) {
    const response = await fetch(root + path)
    if (!response.ok) throw Error('Cannot load ' + root + path)
    return response
  }
  const [beats, data]: [Beats, Chart] = await Promise.all([
    get('beats.json').then((r) => r.json()),
    get('chart.json').then((r) => r.json()),
  ])
  if (!/^[^/\\]+\.[a-z0-9]+$/i.test(beats.file)) throw Error('Invalid track name')
  const bytes = await (await get(encodeURIComponent(beats.file))).arrayBuffer()
  const decoded = await new OfflineAudioContext(2, 1, rate).decodeAudioData(bytes)
  const song = readSong(beats, data, decoded.duration * 1000, name === 'ride')
  const offset = Math.round(((data.startMs ?? 0) * rate) / 1000)
  const channel = (i: number) =>
    decoded.getChannelData(Math.min(i, decoded.numberOfChannels - 1)).subarray(offset)
  return { song, clip: song.wholeLoop ? decoded : undefined, track: radio(channel(0), channel(1)) }
}
