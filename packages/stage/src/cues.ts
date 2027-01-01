import type { Vector3 } from 'three'
import type { Actor } from './actor.ts'
import type { Cue, CueSheet } from './schema.ts'

export type { Cue, CueSheet, StagePlan } from './schema.ts'
type Sample = { -readonly [K in keyof Cue]: Cue[K] }

// Seek by absolute time so a scrub and a live frame produce the same pose.
// Pass a persistent output to avoid allocating a new sample on each frame.
export function sampleCue(sheet: CueSheet, seconds: number, out: Sample = { ...sheet[0] }): Sample {
  if (!sheet.length) throw new Error('Expected at least one cue')
  let low = 0,
    high = sheet.length - 1
  while (high - low > 1) {
    const mid = (low + high) >>> 1
    if (sheet[mid].at <= seconds) low = mid
    else high = mid
  }
  const a = sheet[low],
    b = sheet[high]
  if (seconds <= a.at) return Object.assign(out, a)
  if (seconds >= b.at) return Object.assign(out, b)
  const t = (seconds - a.at) / (b.at - a.at)
  out.at = seconds
  out.yaw = a.yaw + t * (b.yaw - a.yaw)
  out.pitch = a.pitch + t * (b.pitch - a.pitch)
  out.roll = a.roll + t * (b.roll - a.roll)
  out.smile = a.smile + t * (b.smile - a.smile)
  out.blink = a.blink + t * (b.blink - a.blink)
  return out
}

export function applyCue(actor: Actor, target: Vector3, key: Cue) {
  actor.model.rotation.y = key.yaw
  actor.lookAt(target, key)
  actor.face(key.smile, key.blink)
}

export function microLife(seconds: number, loop = false, out = { breath: 0, blink: 0, saccade: 0 }) {
  const period = loop ? 2 : 4.5
  const phase = (seconds % period) / period
  out.breath = Math.sin(seconds * (loop ? Math.PI : 1.8))
  out.blink = Math.max(0, 1 - Math.abs(phase - (loop ? 0.68 : 2 / 4.5)) * (loop ? 20 : 40.5))
  out.saccade = 0.012 * Math.sin(phase * 6 * Math.PI) ** 7
  return out
}
