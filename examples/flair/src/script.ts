import { defaultRecipe, type Recipe } from './recipe'

// Retiming the lead preserves every contact. The throw itself always runs at full speed.
export const tell = 2100
export const finish = 2180
export const launch = 270
export const landing = 1020
const offsets = { early: -300, normal: 0, late: 300 }

export function cueTime(recipe: Recipe) {
  return tell + offsets[recipe.cue]
}

export function takesFor(recipe: Recipe) {
  const shift = offsets[recipe.cue]
  return [
    { id: 'serve', input: 2350 + shift, durationMs: 5100 + shift },
    { id: 'mishap', input: 920, durationMs: 4950 + shift },
  ] as const
}

export function beatsFor(recipe: Recipe) {
  const cue = cueTime(recipe)
  const [{ input }] = takesFor(recipe)
  return {
    setup: 0,
    pour: Math.round((850 * cue) / tell),
    cap: Math.round((1640 * cue) / tell),
    tell: cue,
    pass: input + 640,
    catch: input + landing,
    serve: input + finish,
    spill: cue + 1350,
    flinch: cue + 1500,
    mishap: cue + finish,
  }
}
export function result(input: number, recipe = defaultRecipe) {
  return input < cueTime(recipe) ? 'mishap' : 'serve'
}

export function pass(at: number, recipe = defaultRecipe) {
  return { at, kind: result(at, recipe) } as const
}

// [time, x, y, z, roll]. The tin waits in the crook of the throwing arm.
export const bottleKeys = [
  [0, -0.298, 1.13, 0.31, 0],
  [250, -0.32, 1.09, 0.31, 0.2],
  [650, -0.345, 1.538, 0.31, -2.06],
  [1020, -0.336, 1.501, 0.31, -2.25],
  [1330, -0.411, 0.978, 0.31, 0],
]
export const tinKeys = [
  [0, 0.263, 1.09, 0.33, 0],
  [260, 0.263, 1.09, 0.33, 0],
  [640, 0.074, 1.054, 0.33, 0.22],
  [1060, 0.04, 1.071, 0.33, 0.22],
  [1340, 0.009, 1.026, 0.33, 0],
  [1650, 0.009, 1.026, 0.33, 0],
  [1920, 0.264, 1.289, 0.33, -0.12],
  [2100, 0.265, 1.09, 0.33, -0.22],
  [2210, 0.3, 1.039, 0.33, -0.24],
  [2370, 0.304, 1.369, 0.33, 0],
]
export const lidKeys = [
  [1420, -0.13, 0.853, 0.36, 0],
  [1550, -0.059, 1.24, 0.36, -0.11],
  [1650, 0.009, 1.126, 0.33, 0],
]
export const cleanKeys = [
  [1020, -0.304, 1.369, 0.33, 0],
  [1150, -0.247, 1.134, 0.33, 0.11],
  [1320, -0.225, 1.183, 0.33, 0],
  [1530, -0.15, 0.955, 0.38, 0],
  [1850, 0.132, 0.955, 0.81, 0],
]
export const spillKeys = [
  [1020, -0.304, 1.369, 0.33, 0],
  [1120, -0.265, 1.234, 0.33, -0.29],
  [1310, -0.18, 1.208, 0.29, -1.69],
  [1500, -0.209, 1.234, 0.28, -1.41],
  [1910, -0.295, 1.05, 0.31, -0.25],
]
export const gazeKeys = [
  [0, 0.7, 0],
  [150, 0.7, 0],
  [300, -1, 0.28],
  [730, -1, 0.2],
  [920, 0.1, -0.4],
  [1270, -0.6, -0.7],
  [1630, 0.1, -0.3],
  [1780, 1, 0.11],
  [2100, 1, -0.35],
  [2390, 0.95, 0.8],
  [2750, 0, 1],
  [3060, -1, 0.7],
  [3270, -1, -0.67],
  [3800, 0, -0.72],
  [4060, 0, 0],
]
