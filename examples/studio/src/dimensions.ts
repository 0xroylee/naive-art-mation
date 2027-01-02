import { assertBuild, buildLengths } from './build'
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
export function measurements(recipe: Proportions & { build?: number }) {
  assertProportions(recipe)
  const { build = 0 } = recipe
  assertBuild(build)
  const { head, armLength, legLength } = buildLengths(build)
  const { armScale, legScale, headScale, shoulderScale } = recipe
  return {
    joints,
    angleLimitsDeg,
    shoulderWidthMm: mm.shoulderWidth * shoulderScale,
    upperArmMm: mm.upperArm * armScale * armLength,
    forearmMm: mm.forearm * armScale * armLength,
    thighMm: mm.thigh * legScale * legLength,
    shinMm: mm.shin * legScale * legLength,
    neckToCapMm: mm.neckToCap * headScale * head,
  }
}

export const quadrupedSizes = ['headScale', 'bodyScale', 'legScale'] as const
export type QuadrupedRecipe = Record<(typeof quadrupedSizes)[number], number> & {
  id: string
  defaultActor: 'quadruped'
  style?: string
  finish?: string
}

export function isQuadruped(recipe: { defaultActor: string }): recipe is QuadrupedRecipe {
  return recipe.defaultActor === 'quadruped'
}

export function quadrupedMeasurements(recipe: QuadrupedRecipe) {
  for (const key of quadrupedSizes) {
    const value = recipe[key]
    if (!Number.isFinite(value) || value < 0.8 || value > 1.2) {
      throw new RangeError(`${key} must be between 0.8 and 1.2`)
    }
  }
  // Center distances between the dog.sculta shoulder, hip and paw pivots.
  return {
    bodyLengthMm: 276 * recipe.bodyScale,
    frontLegMm: 152 * recipe.legScale,
    hindLegMm: 148 * recipe.legScale,
  }
}
