// The band plays between judgement cues. All offsets belong to one two-beat
// section. Only the spacing changes with speed, never the pitch or the tail.
import { rate, sine, decay, voices } from './voices'
import type { Section } from './tempo'

function sample(ms: number, voice: (t: number, n: number) => number) {
  let seed = 1982,
    peak = 0
  const data = new Float32Array(ms * 48)
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const env = Math.min(1, i / 55, (data.length - 1 - i) / 1100)
    data[i] = voice(i / rate, seed / 2147483648 - 1) * env
    peak = Math.max(peak, Math.abs(data[i]))
  }
  return data.map((v) => (v * 0.8) / peak)
}

// A short sympathetic string and two quiet early reflections soften the pick.
function pluck(hz: number) {
  return sample(385, (t, noise) => {
    const phase = hz * (t + 0.00054 * (1 - decay(t, 0.024)))
    const body = sine(phase) + 0.34 * sine(phase * 2.005) + 0.23 * sine(phase * 1.498)
    const edge = 0.38 * sine(phase * 3.01) + 0.22 * sine(phase * 4.022) + 0.17 * sine(phase * 6.05)
    const room = (d: number) => (t > d ? sine(hz * (t - d)) * decay(t - d, 0.105) : 0)
    return (
      body * decay(t, 0.106) +
      edge * decay(t, 0.035) +
      noise * 0.18 * decay(t, 0.007) +
      0.13 * room(0.043) +
      0.085 * room(0.083)
    )
  })
}
export type Arrangement = 'brass' | 'bass' | 'drums'
export const defaultBand: Arrangement = 'bass'
export function selectedBand(): Arrangement {
  const value = new URLSearchParams(location.search).get('band')
  return value === 'brass' || value === 'drums' ? value : defaultBand
}

// A pair of slightly detuned, band-limited reeds. The bell brightens
// during the attack and relaxes as the little scoop resolves.
function bell(hz: number) {
  return sample(328, (t, n) => {
    const bend = t - 0.0019 * (1 - decay(t, 0.022)) + 0.00013 * sine(t * 5.8)
    const env = Math.min(1, t / 0.022) * decay(Math.max(0, t - 0.116), 0.058)
    const tone = (p: number) =>
      sine(p) +
      0.58 * sine(2 * p) +
      0.28 * sine(3 * p) +
      decay(t, 0.1) * (0.24 * sine(4 * p) + 0.21 * sine(5 * p) + 0.13 * sine(6 * p))
    return env * (tone(hz * bend) + 0.65 * tone(hz * bend * 1.005) + n * 0.036)
  })
}
function pump(hz: number, edge: number) {
  return sample(302, (t) => {
    const p = hz * t + 0.07 * (1 - decay(t, 0.014))
    const env = (1 - decay(t, 0.011)) * decay(Math.max(0, t - 0.058), 0.063)
    const bite = edge * decay(t, 0.088)
    return env * Math.tanh(1.4 * sine(p) + 0.87 * sine(2 * p) + bite * (sine(3 * p) + 0.49 * sine(5 * p)))
  })
}
function pot(hz: number) {
  return sample(256, (t, n) => {
    const p = hz * t + 0.26 * (1 - decay(t, 0.01))
    return (
      sine(p) * decay(t, 0.071) +
      0.69 * sine(p * 1.97) * decay(t, 0.041) +
      0.38 * sine(p * 3.07) * decay(t, 0.023) +
      0.5 * n * decay(t, 0.004)
    )
  })
}

export function bandSamples(drums = voices()) {
  let last = 0
  const brush = sample(108, (t, n) => {
    const h = n - last
    last = n
    return h * Math.min(t / 0.018, 1) * decay(t, 0.024)
  })
  const bass = sample(366, (t) => {
    const p = 78 * t + 0.52 * (1 - decay(t, 0.011))
    return (sine(p) + 0.48 * sine(2 * p) + 0.15 * sine(3 * p)) * decay(t, 0.119)
  })
  const buzz = sample(525, (t) => {
    const x = 156 * t + 0.018 * sine(t * 4)
    return (
      Math.min(1, t / 0.067) *
      decay(t, 0.256) *
      (sine(x) + 0.55 * sine(x * 1.499) + 0.41 * sine(2.006 * x) + 0.14 * sine(4 * x + 0.16 * sine(2 * x)))
    )
  })
  return {
    buzz,
    sa: bell(312),
    ga: bell(374.4),
    ma: bell(416),
    pa: bell(468),
    ni: bell(561.6),
    upper: bell(624),
    round: pump(78, 0.18),
    open: pump(78, 1.1),
    fifth: pump(117, 0.68),
    oct: pump(156, 0.61),
    clay: pot(156),
    wood: pot(234),
    ring: pot(312),
    tip: pot(468),
    bass,
    brush,
    low: pluck(156),
    reed: pluck(234),
    high: pluck(312),
    bright: pluck(468),
    clack: drums.khartal,
    rim: drums.ti,
    skin: drums.na,
    drum: drums.ge,
  }
}
type Sound = keyof ReturnType<typeof bandSamples>
type Note = { sound: Sound; offset: number; volume: number }
export function groove(part: Section, count: number, style: Arrangement = defaultBand) {
  const id = part.id % count
  const bridge = id >= 52 && id < 58,
    verse = id >= 20 && id < 52
  const opening = id < 8,
    chorus = id >= 58
  const local = chorus ? id - 58 : verse ? id - 20 : id
  const k = local % 4,
    phrase = Math.floor(local / 4),
    lap = Math.floor(part.id / count)
  const notes: Note[] = []
  function add(sound: Sound, step: number, volume: number, delay = 0) {
    notes.push({ sound, offset: Math.round((part.length * step) / 4) + (30 + delay) * 48, volume })
  }
  const variation = (phrase + lap) % 4
  if (bridge) {
    const j = id - 52
    add('buzz', 0, 0.063)
    add(style === 'drums' ? 'clay' : style === 'bass' ? 'open' : 'reed', 2, 0.067)
    if (j > 1) add('brush', 1, 0.017 + 0.005 * j)
    if (j > 2) add('brush', 3, 0.018 + 0.005 * j)
    if (j > 3) {
      add('ring', 1.5, 0.052)
      add('wood', 2.5, 0.069)
    }
    if (j === 5) {
      add('rim', 3, 0.064)
      add('clay', 3.5, 0.083)
    }
    return notes
  }
  // A common pulse makes switching arrangements on the beat possible.
  if (k === 0 || k === 2) add('bass', 0, opening ? 0.069 : 0.095)
  if (style === 'brass') {
    if (k % 2 === 0) add('buzz', 1, 0.042)
    add(k % 2 ? 'drum' : 'skin', 2, k % 2 ? 0.082 : 0.062, 3)
    if (id >= 4) {
      add('brush', 1, 0.027, 6)
      add('clack', 3, 0.024, 3)
    }
    if (id >= 8 && k !== 3) {
      // Three short calls, then an entire section for the player's answer.
      const calls = [
        ['sa', 'ma', 'ga'],
        ['pa', 'ga', 'sa'],
        ['ga', 'pa', 'ni'],
        ['upper', 'pa', 'ma'],
      ] as const
      const sound = calls[variation][k]
      const slot = verse && k === 1 ? 2 : 1
      add(sound, slot, chorus ? 0.089 : 0.078)
      add(sound, slot + 1, 0.014)
      if (k === 2 || (chorus && k === 0)) add(variation % 2 ? 'sa' : 'pa', 3, 0.054)
      if (chorus) add(sound === 'sa' ? 'upper' : sound === 'upper' ? 'sa' : 'high', slot, 0.039)
    }
    if (k === 3 && id >= 8) {
      add('clay', 1, 0.071)
      if (chorus) add('ring', 2.5, 0.059)
    }
  } else if (style === 'bass') {
    // Offbeat bass opens up in four steps. Keep its octave on small speakers.
    add('buzz', 0, 0.046)
    add(k < 2 ? 'round' : 'open', 1, 0.092)
    add('brush', 1, 0.031, 4)
    add('clack', 2, 0.043)
    add('bass', 2, 0.076)
    if (k !== 3) add(k === variation ? 'oct' : 'fifth', 3, 0.081)
    else if (phrase % 2) {
      add('open', 2.5, 0.071)
      add('oct', 3.5, 0.044)
    }
    if (chorus || (verse && k === 1)) add('bright', 2.5, 0.036)
  } else {
    // Low drum asks, high drum answers. Half-step pickups rotate each phrase.
    const low = k % 2 === 0
    add(low ? 'clay' : 'ring', 1, 0.108)
    add(low ? 'wood' : 'drum', 2, 0.096, 4)
    add('brush', 3, 0.028)
    if (k === variation || k === 3) {
      add(low ? 'tip' : 'wood', 1.5, 0.051)
      add(low ? 'ring' : 'clay', 3, 0.089)
      if (k === 3) add('rim', 3.5, 0.054)
    } else add(verse ? 'reed' : 'high', 3, 0.06)
    if (chorus && k !== 3) add(low ? 'ma' : 'sa', 2.5, 0.06)
  }
  return notes
}

// Use exactly the live arrangement for the A/B player and practice loop.
export function addBand(
  out: Float32Array[],
  sections: Section[],
  count: number,
  wrap = false,
  style: Arrangement = defaultBand,
) {
  const samples = bandSamples()
  for (const part of sections) {
    for (const { sound, offset, volume } of groove(part, count, style)) {
      const data = samples[sound],
        start = part.frame + offset
      for (let i = 0; i < data.length; i++) {
        let j = start + i
        if (j >= out[0].length) {
          if (!wrap) break
          j %= out[0].length
        }
        const value = data[i] * volume
        for (const ch of out) ch[j] += value
      }
    }
  }
}
