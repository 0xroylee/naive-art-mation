import { courierAngles as angleLimitsDeg, courierBodyNames as joints, courierLengths as mm } from './courier'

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
export { angleLimitsDeg }

// Straight bind-pose distances between courier.sculta pivots. The GLB check
// verifies these values so the CLI can inspect a recipe without a renderer.
export function measurements(recipe: Proportions) {
  assertProportions(recipe)
  const { armScale, legScale, headScale, shoulderScale } = recipe
  return {
    joints,
    angleLimitsDeg,
    shoulderWidthMm: mm.shoulderWidth * shoulderScale,
    upperArmMm: mm.upperArm * armScale,
    forearmMm: mm.forearm * armScale,
    thighMm: mm.thigh * legScale,
    shinMm: mm.shin * legScale,
    neckToCapMm: mm.neckToCap * headScale,
  }
}
