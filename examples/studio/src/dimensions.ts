export const sizes = ['headScale', 'shoulderScale', 'armScale', 'legScale'] as const
export type Proportions = Record<(typeof sizes)[number], number>

export function assertProportions(recipe: Proportions) {
  for (const key of sizes) {
    const value = recipe[key]
    if (!Number.isFinite(value) || value < 0.9 || value > 1.1) {
      throw new RangeError(`${key} must be between 0.9 and 1.1`)
    }
  }
}

// Interior angles in degrees. A completely straight limb would be 180°.
export const angleLimitsDeg = { elbow: [45, 166], knee: [90, 175] } as const

const joints = [
  'pelvis',
  'torso',
  'head',
  ...['L', 'R'].flatMap((side) =>
    ['eye', 'pupil', 'brow', 'shoulder', 'elbow', 'hand', 'hip', 'knee', 'foot'].map((name) => name + side),
  ),
]

// Straight bind-pose distances between courier.sculta pivots. The GLB check
// verifies these values so the CLI can inspect a recipe without a renderer.
export function measurements(recipe: Proportions) {
  assertProportions(recipe)
  const { armScale, legScale, headScale, shoulderScale } = recipe
  return {
    joints,
    angleLimitsDeg,
    shoulderWidthMm: 368 * shoulderScale,
    upperArmMm: 200 * armScale,
    forearmMm: 195 * armScale,
    thighMm: 240 * legScale,
    shinMm: 240 * legScale,
    neckToCapMm: 272 * headScale,
  }
}
