import type { Change } from './cast/riders'

export const initial = 13
// Scale road speed and distance together. The music follows this curve
// with a gentler response, keeping judgement windows in real time.
// Accelerate quadratically through the first 27 pickups.
// The faster stretch joins with the same slope, then eases toward 370 km/h.
function kmh(steps: number) {
  const x = steps - initial
  if (x < 0) return 71 + 3.5 * x
  if (x <= 27) return 71 + 3.5 * x + 0.08 * x * x
  const join = 71 + 3.5 * 27 + 0.08 * 27 * 27
  const room = 370 - join
  return join + (room * (x - 27)) / (room / (3.5 + 0.16 * 27) + x - 27)
}
// Losing several riders in one miss still costs just one quarter step.
export const missPenalty = 0.25
export function velocity(n: number): number {
  if (!Number.isInteger(n)) {
    const lower = Math.floor(n)
    return velocity(lower) + (velocity(lower + 1) - velocity(lower)) * (n - lower)
  }
  return kmh(n) / 3.6
}
export type Event = Change & {
  fromSpeed: number
  toSpeed: number
  metres: number
  sourceMs: number
  chain?: import('./music/songpack').ChartNote['chain']
}
// The closest repeat taps are 600ms apart. Even at opposing judgement
// boundaries the previous 360ms acceleration is finished.
export function pace(ms: number, change?: Event) {
  const t = (ms - (change?.ms ?? 0)) / 1000
  const v = change?.fromSpeed ?? velocity(initial)
  const dv = (change?.toSpeed ?? v) - v
  const ramp = 0.36,
    u = Math.max(0, Math.min(t / ramp, 1))
  return {
    speed: v + dv * u * u * (3 - 2 * u),
    distance: (change?.metres ?? 0) + v * t + dv * (ramp * u ** 3 * (1 - 0.5 * u) + Math.max(0, t - ramp)),
  }
}
