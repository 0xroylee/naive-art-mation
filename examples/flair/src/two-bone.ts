import { MathUtils, Vector3 } from 'three'

export type Bounds = { angles: readonly [number, number] } | { min: number; max: number }

// All vectors are in the start joint's parent space. Returns two displacements
// measured at bind scale. Each solver owns and reuses its result vectors.
export function twoBone(first: number, second: number, bounds?: Bounds) {
  if (!(first > 0 && second > 0)) throw Error('Expected two nonzero limb segments')
  const length = first + second
  const reach = (degrees: number) =>
    Math.sqrt(
      Math.max(0, first ** 2 + second ** 2 - 2 * first * second * Math.cos(MathUtils.degToRad(degrees))),
    )
  let min = Math.abs(first - second)
  let max = length
  if (bounds && 'angles' in bounds) {
    const [a, b] = bounds.angles
    if (!(0 <= a && a <= b && b <= 180)) throw Error('Invalid joint angles')
    min = reach(a)
    max = reach(b)
  } else if (bounds) {
    if (!(bounds.min >= min && bounds.min <= bounds.max && bounds.max <= max))
      throw Error('Limb bounds exceed physical reach')
    min = bounds.min
    max = bounds.max
  }
  const upper = new Vector3()
  const lower = new Vector3()
  function solve(origin: Vector3, goal: Vector3, pole: Vector3, scale = 1) {
    lower.subVectors(goal, origin)
    const d = MathUtils.clamp(lower.length() / scale, min, max)
    if (lower.lengthSq() === 0) lower.set(0, -1, 0)
    lower.normalize()
    const along = d === 0 ? 0 : (first ** 2 - second ** 2 + d ** 2) / (2 * d)
    const height = Math.sqrt(Math.max(0, first ** 2 - along ** 2))
    upper.copy(pole).addScaledVector(lower, -pole.dot(lower))
    // A parallel guide gives no bend plane. Choose a repeatable perpendicular
    // instead of collapsing the limb or depending on the previous sample.
    if (upper.lengthSq() < 1e-12) {
      if (Math.abs(lower.x) < 0.9) upper.set(1, 0, 0)
      else upper.set(0, 0, 1)
      upper.addScaledVector(lower, -upper.dot(lower))
    }
    upper.setLength(height).addScaledVector(lower, along)
    lower.multiplyScalar(d).sub(upper)
  }
  return { length, upper, lower, solve }
}
